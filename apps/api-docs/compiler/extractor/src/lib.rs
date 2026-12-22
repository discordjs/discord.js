//! TypeScript adapter with in-process tsrs extraction and a Node compatibility bridge.

#[cfg(all(target_arch = "wasm32", feature = "tsrs"))]
mod virtual_package;
#[cfg(all(target_arch = "wasm32", feature = "tsrs"))]
pub use virtual_package::{extract_virtual, extract_virtual_reference, extract_virtual_with_jsdoc};

mod accessors;
mod backend;
pub use backend::{native_requested, use_native};
mod convert;
mod docs;
#[cfg(feature = "tsrs")]
pub mod jsdoc;
mod manifest;
mod release;
mod rollup;
mod session;

pub use session::{SessionExtraction, TypeScriptSession};

use std::{
    fs,
    io::{BufRead, BufReader, Write},
    path::{Path, PathBuf},
    process::{Command, Stdio},
};

use anyhow::{Context, Result, ensure};
use grain_core::{Extraction, Extractor};
use grain_model::{DependencyGraph, EntryPoint, PackageId};
use serde::{Deserialize, Serialize};

pub use manifest::TypeScriptManifest;

pub struct TypeScriptExtractor;

#[derive(Clone)]
pub struct TypeScriptOptions {
    pub manifest: PathBuf,
    pub entry: Option<PathBuf>,
    pub tsconfig: Option<PathBuf>,
    pub typescript: Option<PathBuf>,
    pub bundle: Vec<String>,
    pub entry_points: Vec<TypeScriptEntry>,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct TypeScriptEntry {
    #[serde(flatten)]
    pub route: EntryPoint,
    pub file: PathBuf,
}

#[derive(Debug, Clone, Copy, Default, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum ResolutionMode {
    #[default]
    Auto,
    Import,
    Require,
}

#[derive(Serialize)]
pub struct HostedEntry<'a> {
    pub workspace: &'a Path,
    pub specifier: &'a str,
    pub subpath: &'a str,
    pub mode: ResolutionMode,
    pub types_manifest: Option<&'a Path>,
}

#[derive(Debug)]
pub struct MissingHostedDeclarations(String);

impl std::fmt::Display for MissingHostedDeclarations {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(formatter, "No published declaration entry for {}", self.0)
    }
}

impl std::error::Error for MissingHostedDeclarations {}

pub fn extract_hosted(options: &TypeScriptOptions, entry: &HostedEntry<'_>) -> Result<Extraction> {
    ensure!(
        options.typescript.is_some() || native_requested(),
        "hosted extraction requires a separately chosen TypeScript compiler"
    );
    let (coordinate, declarations) = compile(options, Some(entry), &options.entry_points, false)?;
    let inputs = grain_core::ExtractionInputs {
        paths: declarations.input_paths.clone(),
        uncacheable: declarations.input_discovery_error.clone(),
    };
    Ok(Extraction {
        inputs,
        package: convert::convert(coordinate, declarations),
        dependencies: DependencyGraph::default(),
    })
}

impl Extractor for TypeScriptExtractor {
    type Options = TypeScriptOptions;

    fn extract(&self, options: &Self::Options) -> Result<Extraction> {
        let (coordinate, declarations) = compile(options, None, &options.entry_points, false)?;
        let inputs = grain_core::ExtractionInputs {
            paths: declarations.input_paths.clone(),
            uncacheable: declarations.input_discovery_error.clone(),
        };
        let package = convert::convert(coordinate, declarations);
        Ok(Extraction {
            inputs,
            package,
            dependencies: DependencyGraph::default(),
        })
    }
}

pub fn declaration_rollup(
    options: &TypeScriptOptions,
    minimum: grain_model::Release,
    omit_trimming_comments: bool,
) -> Result<String> {
    let (_, output) = compile(options, None, &[], true)?;
    rollup::render(&output, minimum, omit_trimming_comments)
}

fn compile(
    options: &TypeScriptOptions,
    hosted: Option<&HostedEntry<'_>>,
    additional: &[TypeScriptEntry],
    for_rollup: bool,
) -> Result<(PackageId, convert::CompilerOutput)> {
    let _total = grain_core::profile::phase("ts.compile_total");
    if use_native(options.typescript.as_deref()) {
        #[cfg(feature = "tsrs")]
        {
            return convert::tsrs::compile(options, hosted, additional, for_rollup);
        }
        #[cfg(not(feature = "tsrs"))]
        anyhow::bail!("build Graindoc with --features tsrs to enable the native compiler");
    }
    compile_bridge(options, hosted, additional, for_rollup)
}

fn compile_bridge(
    options: &TypeScriptOptions,
    hosted: Option<&HostedEntry<'_>>,
    additional: &[TypeScriptEntry],
    for_rollup: bool,
) -> Result<(PackageId, convert::CompilerOutput)> {
    let setup = grain_core::profile::phase("ts.setup");
    let (coordinate, arguments) = prepare(options, hosted, additional, for_rollup)?;
    let dir = compiler_directory()?;
    drop(setup);
    let bridge = grain_core::profile::phase("ts.bridge_process");
    // The entry-point list alone can exceed the OS limit on a single argument.
    // The one-shot bridge reads the entire request before producing any output.
    let request = serde_json::to_vec(&arguments)?;
    let mut child = Command::new("node")
        .arg(dir.path().join("bridge.cjs"))
        .arg("--records")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .context("run the TypeScript compiler bridge")?;
    let sent = child.stdin.take().unwrap().write_all(&request);
    // Drain stderr concurrently so diagnostics cannot block the stdout pipe.
    let stdout = child.stdout.take().unwrap();
    let waiter = std::thread::spawn(move || child.wait_with_output());
    let decoded = read_records(BufReader::with_capacity(64 * 1024, stdout));
    let result = waiter
        .join()
        .map_err(|_| anyhow::anyhow!("compiler waiter panicked"))?
        .context("wait for the TypeScript compiler bridge")?;
    drop(bridge);
    if grain_core::profile::enabled() {
        eprint!("{}", String::from_utf8_lossy(&result.stderr));
    }
    if let Some(hosted) = hosted.filter(|_| result.status.code() == Some(42)) {
        return Err(MissingHostedDeclarations(hosted.specifier.to_owned()).into());
    }
    ensure!(
        result.status.success(),
        "TypeScript compiler bridge failed: {}",
        String::from_utf8_lossy(&result.stderr).trim()
    );
    sent.context("send the TypeScript compiler request")?;
    Ok((coordinate, decoded.context("decode compiler output")?))
}

fn read_records(mut input: impl BufRead) -> Result<convert::CompilerOutput> {
    let mut line = Vec::new();
    input.read_until(b'\n', &mut line)?;
    ensure!(line.last() == Some(&b'\n'), "truncated compiler header");
    let _decode = grain_core::profile::phase("ts.decode_stream");
    let (nodes, exports, mut output): (usize, usize, convert::CompilerOutput) =
        serde_json::from_slice(&line)?;
    ensure!(
        output.nodes.is_empty() && output.exports.is_empty(),
        "unexpected inline compiler rows"
    );
    read_rows(&mut input, &mut line, nodes, &mut output.nodes)?;
    read_rows(&mut input, &mut line, exports, &mut output.exports)?;
    ensure!(
        input.fill_buf()?.is_empty(),
        "unexpected trailing compiler records"
    );
    Ok(output)
}

fn read_rows<T: serde::de::DeserializeOwned>(
    input: &mut impl BufRead,
    line: &mut Vec<u8>,
    count: usize,
    rows: &mut Vec<T>,
) -> Result<()> {
    rows.try_reserve_exact(count)?;
    for _ in 0..count {
        line.clear();
        input.read_until(b'\n', line)?;
        ensure!(line.last() == Some(&b'\n'), "truncated compiler record");
        rows.push(serde_json::from_slice(line)?);
    }
    Ok(())
}

fn prepare(
    options: &TypeScriptOptions,
    hosted: Option<&HostedEntry<'_>>,
    additional: &[TypeScriptEntry],
    for_rollup: bool,
) -> Result<(PackageId, Vec<String>)> {
    let manifest_path = options
        .manifest
        .canonicalize()
        .with_context(|| format!("locate package.json at {}", options.manifest.display()))?;
    let manifest = TypeScriptManifest::read(&manifest_path)?;
    let coordinate = manifest
        .coordinate()
        .with_context(|| format!("read identity of {}", manifest_path.display()))?;
    let mut additional = validated_entries(additional)?;
    let mut primary_route = hosted
        .filter(|entry| entry.subpath != ".")
        .map(|entry| EntryPoint {
            path: entry.subpath.to_owned(),
            conditions: Vec::new(),
        });
    let entry = if hosted.is_some() {
        PathBuf::new()
    } else {
        let entry = options
            .entry
            .clone()
            .or_else(|| manifest.declaration_entry(&manifest_path));
        let entry = match entry {
            Some(entry) => entry,
            None if !additional.is_empty() => {
                let primary = additional.remove(0);
                primary_route = Some(primary.route);
                primary.file
            }
            None => manifest_path.with_file_name("index.d.ts"),
        };
        let entry = entry.canonicalize().with_context(|| format!(
            "locate declaration entry point {}. Build the package declarations or set input.entry to an existing declaration file",
            entry.display()
        ))?;
        ensure!(
            manifest::is_declaration(&entry),
            "TypeScript entry point must be a declaration file"
        );
        entry
    };
    let path = |path: &Path| -> Result<String> {
        Ok(path
            .to_str()
            .context("TypeScript paths must be UTF-8")?
            .to_owned())
    };
    Ok((
        coordinate,
        vec![
            path(&entry)?,
            path(&manifest_path)?,
            options
                .tsconfig
                .as_deref()
                .map(path)
                .transpose()?
                .unwrap_or_default(),
            options
                .typescript
                .as_deref()
                .map(path)
                .transpose()?
                .unwrap_or_default(),
            serde_json::to_string(&options.bundle)?,
            serde_json::to_string(&hosted)?,
            serde_json::to_string(&additional)?,
            serde_json::to_string(&primary_route)?,
            for_rollup.to_string(),
        ],
    ))
}

fn compiler_directory() -> Result<tempfile::TempDir> {
    let dir = tempfile::Builder::new().prefix("grain-tsc-").tempdir()?;
    for (name, source) in [
        ("bridge.cjs", include_str!("compiler/bridge.cjs")),
        ("worker.cjs", include_str!("compiler/worker.cjs")),
        ("inputs.cjs", include_str!("compiler/inputs.cjs")),
        ("prose-edits.cjs", include_str!("compiler/prose-edits.cjs")),
        ("profile.cjs", include_str!("compiler/profile.cjs")),
        ("output.cjs", include_str!("compiler/output.cjs")),
        ("bindings.cjs", include_str!("compiler/bindings.cjs")),
        ("native.cjs", include_str!("compiler/native.cjs")),
        (
            "declaration-map.cjs",
            include_str!("compiler/declaration-map.cjs"),
        ),
        (
            "signature-types.cjs",
            include_str!("compiler/signature-types.cjs"),
        ),
        ("entry.cjs", include_str!("compiler/entry.cjs")),
        ("events.cjs", include_str!("compiler/events.cjs")),
        ("inherited.cjs", include_str!("compiler/inherited.cjs")),
        (
            "semantic-types.cjs",
            include_str!("compiler/semantic-types.cjs"),
        ),
        ("doc-config.cjs", include_str!("compiler/doc-config.cjs")),
        ("merges.cjs", include_str!("compiler/merges.cjs")),
        ("source.cjs", include_str!("compiler/source.cjs")),
        ("rollup.cjs", include_str!("compiler/rollup.cjs")),
        ("program.cjs", include_str!("compiler/program.cjs")),
        (
            "declarations.cjs",
            include_str!("compiler/declarations.cjs"),
        ),
    ] {
        fs::write(dir.path().join(name), source)?;
    }
    Ok(dir)
}

#[test]
fn streamed_compiler_records_require_complete_frames() {
    let header =
        r#"{"nodes":[],"exports":[],"diagnostics":[],"doc_config":{},"package_documentation":""}"#;
    let empty = format!("[0,0,{header}]\n");
    assert!(read_records(empty.as_bytes()).is_ok());
    for invalid in [
        format!("[0,0,{header}]"),
        format!("[1,0,{header}]\n"),
        format!("[0,1,{header}]\n{{}}"),
        format!("{empty}{{}}\n"),
    ] {
        assert!(read_records(invalid.as_bytes()).is_err());
    }
}

fn validated_entries(additional: &[TypeScriptEntry]) -> Result<Vec<TypeScriptEntry>> {
    validated_entries_with(additional, Path::canonicalize)
}

fn validated_entries_with(
    additional: &[TypeScriptEntry],
    canonicalize: impl Fn(&Path) -> std::io::Result<PathBuf>,
) -> Result<Vec<TypeScriptEntry>> {
    let mut additional = additional.to_vec();
    for entry in &mut additional {
        ensure!(
            !entry.route.path.is_empty()
                && (entry.route.path != "." || !entry.route.conditions.is_empty()),
            "an additional TypeScript entry needs a path or root conditions"
        );
        entry.file = canonicalize(&entry.file).with_context(|| {
            format!(
                "locate entry point {} at {}",
                entry.route.label(),
                entry.file.display()
            )
        })?;
        ensure!(
            manifest::is_declaration(&entry.file),
            "entry point {} must be a declaration file",
            entry.route.label()
        );
        entry.route.conditions.sort();
        entry.route.conditions.dedup();
    }
    additional.sort_by(|a, b| a.route.cmp(&b.route));
    for pair in additional.windows(2) {
        ensure!(
            pair[0].route != pair[1].route,
            "duplicate TypeScript entry point {}",
            pair[0].route.label()
        );
    }
    Ok(additional)
}
