use crate::{
    TypeScriptOptions,
    convert::{self, tsrs},
};
use anyhow::{Result, ensure};
use std::{collections::BTreeMap, path::Path};

/// Extract a single npm package using only the supplied virtual declarations.
pub fn extract_virtual(
    name: &str,
    version: &str,
    entry: &str,
    files: BTreeMap<String, String>,
) -> Result<grain_model::Package> {
    extract_virtual_with_jsdoc(name, version, entry, files, BTreeMap::new(), false)
}

/// Supply package-local JavaScript and declaration maps separately from compiler entries.
/// Named class lookup is an explicit fallback for releases without maps.
pub fn extract_virtual_with_jsdoc(
    name: &str,
    version: &str,
    entry: &str,
    files: BTreeMap<String, String>,
    sources_for_docs: BTreeMap<String, String>,
    named_classes: bool,
) -> Result<grain_model::Package> {
    extract(
        name,
        version,
        entry,
        files,
        sources_for_docs,
        named_classes,
        true,
    )
}

/// Build a registry reference without collecting TypeScript compiler diagnostics.
/// Use `extract_virtual_with_jsdoc` when the consumer also displays diagnostics.
pub fn extract_virtual_reference(
    name: &str,
    version: &str,
    entry: &str,
    files: BTreeMap<String, String>,
    sources_for_docs: BTreeMap<String, String>,
    named_classes: bool,
) -> Result<grain_model::Package> {
    extract(
        name,
        version,
        entry,
        files,
        sources_for_docs,
        named_classes,
        false,
    )
}

fn extract(
    name: &str,
    version: &str,
    entry: &str,
    files: BTreeMap<String, String>,
    sources_for_docs: BTreeMap<String, String>,
    named_classes: bool,
    diagnostics: bool,
) -> Result<grain_model::Package> {
    ensure!(
        files.contains_key(entry),
        "missing declaration entry {entry}"
    );
    let mut sources = BTreeMap::new();
    for (path, text) in files {
        ensure!(
            !path.contains(['\\', ':', '\0'])
                && path.split('/').all(|part| !matches!(part, "" | "." | ".."))
                && crate::manifest::is_declaration(Path::new(&path)),
            "expected a relative declaration path, got {path}"
        );
        sources.insert(format!("/package/{path}"), text);
    }
    let mut classes = BTreeMap::new();
    for (path, text) in sources_for_docs {
        let js = matches!(
            Path::new(&path).extension().and_then(|e| e.to_str()),
            Some("js" | "cjs" | "mjs")
        );
        ensure!(
            !path.contains(['\\', ':', '\0'])
                && path
                    .split('/')
                    .all(|part| !matches!(part, "" | "." | ".." | "node_modules"))
                && (js || path.ends_with(".map")),
            "invalid source path {path}"
        );
        if js
            && named_classes
            && path.starts_with("src/")
            && let Some(stem) = Path::new(&path).file_stem().and_then(|v| v.to_str())
        {
            classes
                .entry(stem.to_string())
                .and_modify(|p| *p = None)
                .or_insert(Some(path.clone()));
        }
        sources.insert(format!("/package/{path}"), text);
    }
    let manifest = "/package/package.json";
    sources.insert(
        manifest.into(),
        serde_json::json!({"name": name, "version": version, "types": entry}).to_string(),
    );
    let options = TypeScriptOptions {
        manifest: manifest.into(),
        entry: Some(Path::new("/package").join(entry)),
        tsconfig: None,
        typescript: None,
        bundle: vec![],
        entry_points: vec![],
    };
    let inputs = tsrs::Inputs::memory(sources);
    let (id, output) = tsrs::compile_package(&options, None, &[], false, &inputs, diagnostics)?;
    let mut package = convert::convert(id, output);
    crate::jsdoc::enrich_sources(&mut package, &classes, |path| {
        tsrs_vfs::FS::read_file(&inputs, &format!("/package/{path}"))
    });
    Ok(package)
}
