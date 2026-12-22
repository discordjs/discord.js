//! In-process compiler for declaration extraction, rollups, and session refreshes.
mod declarations;
mod events;
mod inherited;
mod inputs;
pub(crate) use inputs::Inputs;
#[cfg(any(not(target_arch = "wasm32"), target_os = "wasi"))]
mod maps;
#[cfg(test)]
mod parity;
mod signatures;
mod templates;
mod tsdoc;

use super::*;
use crate::{HostedEntry, TypeScriptEntry, TypeScriptManifest, TypeScriptOptions};
use anyhow::{Context as _, Result, ensure};
use grain_model::{Ecosystem, EntryPoint, PackageSelector, Severity};
use std::{collections::HashMap, path::Path, sync::Arc};
use tsrs_ast::{
    self as ast, Kind as K, Node as AstNode, SourceFile, Symbol as Binding, SymbolFlags,
};
use tsrs_compiler::{self as compiler, Checker, Context, Program, ProgramOptions};
use tsrs_core::{
    CompilerOptions, ModuleKind, ModuleResolutionKind, P, ScriptTarget, Tristate,
    tspath::ComparePathsOptions,
};
use tsrs_scanner as scanner;
use tsrs_vfs::{FS, bundled};

type Decl = P<AstNode>;
type Sym = P<Binding>;
type File = P<SourceFile>;

struct ConfigHost(String, Inputs);
impl tsrs_tsoptions::ParseConfigHost for ConfigHost {
    fn fs(&self) -> &dyn FS {
        &self.1
    }
    fn get_current_directory(&self) -> &str {
        &self.0
    }
    fn is_content_mapper_package_allowed(&self, _: &str) -> bool {
        false
    }
}

impl tsrs_module::ResolutionHost for ConfigHost {
    fn fs(&self) -> &dyn FS {
        &self.1
    }
    fn get_current_directory(&self) -> &str {
        &self.0
    }
}

// Match the hosted TypeScript reader's NodeNext resolution order. The
// primary entry determines which declaration owns the unqualified ID.
fn hosted_file(entry: &HostedEntry<'_>, root: &Path) -> Result<Option<std::path::PathBuf>> {
    use crate::ResolutionMode;
    let host = ConfigHost(
        entry.workspace.to_string_lossy().into_owned(),
        Inputs::default(),
    );
    let resolver = tsrs_module::new_resolver(tsrs_module::ResolverOptions::new(
        &host,
        P::new(CompilerOptions {
            module: ModuleKind::NODE_NEXT,
            module_resolution: ModuleResolutionKind::NODE_NEXT,
            ..Default::default()
        }),
    ));
    for (mode, name) in [
        (ModuleKind::ES_NEXT, "__grain_import__.mts"),
        (ModuleKind::COMMON_JS, "__grain_require__.cts"),
    ] {
        if matches!(entry.mode, ResolutionMode::Require) && mode == ModuleKind::ES_NEXT
            || matches!(entry.mode, ResolutionMode::Import) && mode == ModuleKind::COMMON_JS
        {
            continue;
        }
        let (resolution, _) = resolver
            .resolve_module_name(
                entry.specifier,
                &entry.workspace.join(name).to_string_lossy(),
                mode,
                None,
            )
            .map_err(anyhow::Error::msg)?;
        let file = Path::new(resolution.resolved_file_name);
        if crate::manifest::is_declaration(file)
            && let Ok(file) = file.canonicalize()
            && file.starts_with(root)
        {
            return Ok(Some(file));
        }
    }
    Ok(None)
}

struct Reader<'a> {
    checker: &'a mut Checker,
    rollup: bool,
    roots: HashMap<File, String>,
    external: HashMap<File, PackageSelector>,
    ids: HashMap<Decl, usize>,
    bindings: HashMap<Sym, usize>,
    // Type rendering can depend on the enclosing declaration's imports and generics.
    rendered: HashMap<(Decl, P<tsrs_checker::Type>), CompilerType>,

    nodes: Vec<Node>,
    exports: Vec<CompilerExport>,
}

pub(crate) fn compile(
    options: &TypeScriptOptions,
    hosted: Option<&HostedEntry<'_>>,
    additional: &[TypeScriptEntry],
    rollup: bool,
) -> Result<(PackageId, CompilerOutput)> {
    compile_with_inputs(options, hosted, additional, rollup, &Inputs::default())
}

pub(crate) fn compile_with_inputs(
    options: &TypeScriptOptions,
    hosted: Option<&HostedEntry<'_>>,
    additional: &[TypeScriptEntry],
    rollup: bool,
    inputs: &Inputs,
) -> Result<(PackageId, CompilerOutput)> {
    compile_package(options, hosted, additional, rollup, inputs, true)
}

pub(crate) fn compile_package(
    options: &TypeScriptOptions,
    hosted: Option<&HostedEntry<'_>>,
    additional: &[TypeScriptEntry],
    rollup: bool,
    inputs: &Inputs,
    diagnostics_enabled: bool,
) -> Result<(PackageId, CompilerOutput)> {
    let setup = grain_core::profile::phase("ts.native.program");
    let path = inputs.canonicalize(&options.manifest)?;
    let manifest = inputs.manifest(&path)?;
    let coordinate = manifest.coordinate()?;
    let source = hosted.and_then(|h| h.types_manifest).unwrap_or(&path);
    let types_manifest;
    let declarations = if source == path {
        &manifest
    } else {
        types_manifest = inputs.manifest(source)?;
        &types_manifest
    };
    let root = source.parent().context("missing package root")?;
    inputs.workspace(root);
    let mut entries = crate::validated_entries_with(additional, |p| inputs.canonicalize(p))?;
    let primary = if let Some(h) = hosted {
        hosted_file(h, root)?
    } else {
        options
            .entry
            .clone()
            .or_else(|| declarations.declaration_entry(source))
    };
    if let Some(file) = primary {
        entries.insert(
            0,
            TypeScriptEntry {
                file,
                route: EntryPoint {
                    path: hosted.map_or(".", |h| h.subpath).into(),
                    conditions: vec![],
                },
            },
        );
    }
    if entries.is_empty() && hosted.is_none() {
        entries.push(TypeScriptEntry {
            file: root.join("index.d.ts"),
            route: EntryPoint {
                path: ".".into(),
                conditions: vec![],
            },
        });
    }
    if entries.is_empty() {
        if let Some(h) = hosted {
            return Err(crate::MissingHostedDeclarations(h.specifier.to_string()).into());
        }
        anyhow::bail!("no TypeScript declaration entry");
    }
    // Hosted extractions must not inherit the server's ambient @types.
    // Catalog generation can run in a scratch directory inside a JS checkout.
    let cwd = match hosted {
        Some(entry) => entry.workspace.canonicalize()?,
        None if cfg!(target_arch = "wasm32") => root.to_owned(),
        None => std::env::current_dir()?,
    };
    let type_roots = hosted.map(|_| {
        vec![
            cwd.join("node_modules/@types")
                .to_string_lossy()
                .into_owned(),
        ]
    });
    let cwd = cwd.to_string_lossy().into_owned();
    let fs = Arc::new(bundled::wrap_fs(inputs.clone()));
    let mut settings = CompilerOptions {
        module: ModuleKind::NODE_NEXT,
        module_resolution: ModuleResolutionKind::NODE_NEXT,
        target: ScriptTarget::ES_NEXT,
        type_roots,
        no_emit: Tristate::True,
        ..Default::default()
    };
    let config = options.tsconfig.clone().or_else(|| {
        if hosted.is_none() {
            root.ancestors()
                .map(|d| d.join("tsconfig.json"))
                .find(|p| inputs.file_exists(&p.to_string_lossy()))
        } else {
            None
        }
    });
    if let Some(p) = &config {
        let (parsed, _) = tsrs_tsoptions::get_parsed_command_line_of_config_file(
            &inputs.canonicalize(p)?.to_string_lossy(),
            None,
            None,
            &ConfigHost(cwd.clone(), inputs.clone()),
            None,
        );
        let opts = parsed
            .and_then(|p| p.compiler_options())
            .context("cannot parse TypeScript configuration")?;
        settings = (*opts).clone();
        if settings.target == Default::default() {
            settings.target = ScriptTarget::ES_NEXT;
        }
        settings.no_emit = Tristate::True;
    }
    let mut files = vec![];
    for e in &mut entries {
        e.file = inputs.canonicalize(&e.file)?;
        ensure!(
            hosted.is_none() || e.file.starts_with(root),
            "entry outside package"
        );
        ensure!(
            crate::manifest::is_declaration(&e.file),
            "expected a declaration file"
        );
        let file = e.file.to_string_lossy().into_owned();
        if !files.contains(&file) {
            files.push(file)
        }
    }
    let command = tsrs_tsoptions::new_parsed_command_line(
        P::new(settings),
        files,
        vec![],
        ComparePathsOptions {
            use_case_sensitive_file_names: fs.use_case_sensitive_file_names(),
            current_directory: cwd.clone(),
        },
    );
    let host = compiler::new_compiler_host(&cwd, fs, &bundled::lib_path(), None, None, None);
    let ctx = Context::background();
    let mut opts = ProgramOptions::new(P::new(command), host);
    opts.checker_regions = true;
    opts.checker_diagnostic_regions = true;
    opts.regions = Some(Default::default());
    let program =
        compiler::new_program(&ctx, opts).map_err(|_| anyhow::anyhow!("compiler cancelled"))?;
    // Registry packs serialize declarations, never compiler diagnostics.
    // Keep the type checker for symbol resolution but avoid checking every body.
    let mut diagnostics = Vec::new();
    if diagnostics_enabled {
        diagnostics.extend(program.get_global_diagnostics(&ctx));
        diagnostics.extend(program.get_program_diagnostics());
        diagnostics.extend(program.get_syntactic_diagnostics(&ctx, None));
    }
    drop(setup);
    // Binding is complete. The diagnostic workers own the program's checker
    // pool, so traversal uses its own checker over the same bound sources.
    // Only diagnostics cross the join, never checker-specific symbols or types.
    let request = Request {
        root,
        entries: &entries,
        bundle: &options.bundle,
        rollup,
        inputs,
    };
    let result = std::thread::scope(|scope| {
        if !diagnostics_enabled {
            let mut checker = program.get_type_checker(&ctx);
            return read_program(program, &mut checker, &request, || Ok(Vec::new()));
        }
        let semantic = || {
            let _phase = grain_core::profile::phase("ts.semantic");
            program.get_semantic_diagnostics(&ctx, None)
        };
        let worker = if program.single_threaded() {
            None
        } else {
            std::thread::Builder::new()
                .spawn_scoped(scope, semantic)
                .ok()
        };
        let Some(checking) = worker else {
            diagnostics.extend(semantic());
            let mut checker = program.get_type_checker(&ctx);
            return read_program(program, &mut checker, &request, || Ok(diagnostics));
        };
        let region = tsrs_core::arena::Region::new_scratch(1 << 20);
        let _scope = region.enter_scratch();
        let mut checker = tsrs_checker::new_checker(program);
        read_program(program, &mut checker, &request, || {
            diagnostics.extend(
                checking
                    .join()
                    .map_err(|_| anyhow::anyhow!("semantic worker panicked"))?,
            );
            Ok(diagnostics)
        })
    });
    // SAFETY: this one-shot program is never shared with an update. All checker
    // handles and AST pointers stay inside read_program. Its output is owned.
    unsafe { compiler::free_unshared_program(program) };
    let mut result = result?;
    if hosted.is_none() && inputs.file_exists(&root.join("tsdoc.json").to_string_lossy()) {
        result.doc_config = tsdoc::load(inputs, &root.join("tsdoc.json"), &mut Default::default())?;
    }
    Ok((coordinate, result))
}

struct Request<'a> {
    root: &'a Path,
    entries: &'a [TypeScriptEntry],
    bundle: &'a [String],
    rollup: bool,
    inputs: &'a Inputs,
}

fn read_program(
    program: &'static Program,
    checker: &mut Checker,
    request: &Request<'_>,
    diagnostics: impl FnOnce() -> Result<Vec<P<ast::Diagnostic>>>,
) -> Result<CompilerOutput> {
    let Request {
        root,
        entries,
        bundle,
        rollup,
        inputs,
    } = *request;
    let _time = grain_core::profile::phase("ts.traversal");

    let mut reader = Reader {
        rollup,
        checker,
        roots: HashMap::new(),
        external: HashMap::new(),
        ids: HashMap::new(),
        bindings: HashMap::new(),
        rendered: HashMap::new(),

        nodes: vec![],
        exports: vec![],
    };
    let mut paths = vec![root.to_owned()];
    let mut origins = HashMap::new();
    for &file in program.source_files() {
        let path = Path::new(file.file_name());
        if program.is_source_file_default_library(file.path()) {
            continue;
        }
        paths.push(path.to_owned());
        let Some(dir) = path.parent() else { continue };
        let origin = origins.entry(dir.to_owned()).or_insert_with(|| {
            dir.ancestors().find_map(|d| {
                let manifest = d.join("package.json");
                if !inputs.file_exists(&manifest.to_string_lossy()) {
                    return None;
                }
                inputs
                    .manifest(&manifest)
                    .ok()?
                    .coordinate()
                    .ok()
                    .map(|p| (d.to_owned(), p))
            })
        });
        if let Some((base, id)) = origin {
            let relative = || {
                path.strip_prefix(&*base)
                    .map(|p| p.to_string_lossy().replace('\\', "/"))
            };
            if base == root {
                reader.roots.insert(file, relative()?);
            } else {
                if bundle.iter().any(|b| {
                    b == &id.name
                        || b.strip_suffix('*')
                            .is_some_and(|prefix| id.name.starts_with(prefix))
                }) {
                    reader
                        .roots
                        .insert(file, format!("dependencies/{}/{}", id.name, relative()?));
                }
                reader.external.insert(
                    file,
                    PackageSelector {
                        ecosystem: Some(Ecosystem::Npm),
                        name: id.name.clone(),
                        version: Some(id.version.clone()),
                    },
                );
            }
        } else if let Ok(rel) = path.strip_prefix(root) {
            reader
                .roots
                .insert(file, rel.to_string_lossy().into_owned());
        }
    }
    let mut routes = vec![];
    let mut package_documentation = String::new();
    for entry in entries {
        let file = program
            .get_source_file(&entry.file.to_string_lossy())
            .context("compiler could not load entry")?;
        if routes.is_empty()
            && let Some(&first) = file.statements().nodes().first()
            && let Some(doc) = file.text()
                [..scanner::get_token_pos_of_node(first, file, false) as usize]
                .split_once("/**")
                .and_then(|(_, rest)| rest.split_once("*/"))
                .map(|(doc, _)| doc)
            && doc.split_whitespace().any(|s| s == "@packageDocumentation")
        {
            package_documentation = declarations::clean_doc(doc);
        }
        let route = (entry.route.path != "." || !entry.route.conditions.is_empty())
            .then(|| entry.route.clone());
        reader.collect_exports(file, routes.len());
        routes.push(route);
    }
    if !package_documentation.is_empty() {
        for n in &mut reader.nodes {
            if n.markdown == package_documentation {
                n.markdown.clear();
            }
        }
    }
    for sym in reader.bindings.keys() {
        if sym.declarations().len() < 2 {
            continue;
        }
        for kind in [
            K::InterfaceDeclaration,
            K::ModuleDeclaration,
            K::EnumDeclaration,
        ] {
            let mut group = sym
                .declarations()
                .iter()
                .filter(|n| n.kind() == kind)
                .filter_map(|n| reader.ids.get(n).copied());
            if let Some(first) = group.next() {
                for part in group {
                    reader.nodes[first].merged_with.push(part);
                    reader.nodes[part].merged_with.push(first);
                }
            }
        }
    }
    if rollup {
        reader.templates();
    }
    drop(_time);
    let diagnostics: Vec<_> = diagnostics()?
        .into_iter()
        .map(|d| {
            let mut message = vec![];
            compiler::diagnosticwriter::write_flattened_diagnostic_message(&mut message, d, "\n");
            let source = d.file().and_then(|f| reader.source(f, d.pos()?, d.end()?));
            Diagnostic {
                code: format!("ts{}", d.code()),
                message: String::from_utf8_lossy(&message).into_owned(),
                source,
                symbol: None,
                severity: if d.category() == tsrs_diagnostics::Category::Error {
                    Severity::Error
                } else {
                    Severity::Warning
                },
            }
        })
        .collect();
    #[cfg(any(not(target_arch = "wasm32"), target_os = "wasi"))]
    let diagnostics = {
        let mut diagnostics = diagnostics;
        maps::apply(inputs, &mut reader, root, &mut diagnostics, &mut paths);
        diagnostics
    };
    Ok(CompilerOutput {
        nodes: reader.nodes,
        exports: reader.exports,
        diagnostics,
        entry_points: routes,
        input_paths: paths,
        input_discovery_error: Some("native input observations are session-local".into()),
        package_documentation,
        doc_config: BTreeMap::new(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn hosted_import_precedes_require_and_preserves_external_routes() -> Result<()> {
        let tmp = tempfile::tempdir()?;
        let outer = tmp.path().canonicalize()?;
        let ambient = outer.join("node_modules/@types/leak");
        fs::create_dir_all(&ambient)?;
        fs::write(ambient.join("index.d.ts"), "declare const leak: string;")?;
        let workspace = outer.join("scratch");
        let root = workspace.join("node_modules/pkg");
        let dep = workspace.join("node_modules/dep");
        fs::create_dir_all(&root)?;
        fs::create_dir_all(&dep)?;
        let manifest = root.join("package.json");
        fs::write(
            &manifest,
            r#"{"name":"pkg","version":"1.0.0","types":"require.d.cts","exports":{".":{"import":"./import.d.mts","require":"./require.d.cts"}}}"#,
        )?;
        fs::write(
            root.join("require.d.cts"),
            "export interface RequireOnly {}",
        )?;
        fs::write(root.join("import.d.mts"), "export * from 'dep/v10';")?;
        fs::write(
            dep.join("package.json"),
            r#"{"name":"dep","version":"1.0.0","exports":{"./v10":"./v10.d.ts"}}"#,
        )?;
        fs::write(
            dep.join("v10.d.ts"),
            "interface Internal {} export { Internal as Item };",
        )?;
        let options = TypeScriptOptions {
            manifest,
            entry: None,
            typescript: None,
            tsconfig: None,
            bundle: vec![],
            entry_points: vec![],
        };
        let hosted = HostedEntry {
            workspace: &workspace,
            specifier: "pkg",
            subpath: ".",
            mode: crate::ResolutionMode::Auto,
            types_manifest: None,
        };
        let (_, result) = compile(&options, Some(&hosted), &[], false)?;
        assert!(
            !result
                .input_paths
                .iter()
                .any(|file| file.starts_with(&ambient))
        );
        let CompilerReference::External(reference) = &result.exports[0].reference else {
            panic!("expected dep/v10")
        };
        assert_eq!(reference.entry_point.as_ref().unwrap().path, "./v10");
        assert_eq!(reference.path, ["Item"]);
        Ok(())
    }

    #[test]
    fn in_process_declarations_preserve_bindings_events_and_docs() -> Result<()> {
        let temp = tempfile::tempdir()?;
        let root = temp.path();
        let manifest = root.join("package.json");
        fs::write(
            &manifest,
            r#"{"name":"native-test","version":"1.0.0","types":"index.d.ts"}"#,
        )?;
        fs::write(
            root.join("index.d.ts"),
            r#"/** Native package.
 * @packageDocumentation
 */
export * as Utils from "./utils";
export * from "./extra";
export interface Events { change: [value: string, previous?: string]; }
declare class EventEmitter<T> { value: T; }
/** Notifications. */
export declare class Client extends EventEmitter<Events> {}
export interface Merged { x: number }
export interface Merged { y: string }
"#,
        )?;
        fs::write(
            root.join("utils.d.ts"),
            "export declare function get(): number;",
        )?;
        fs::write(root.join("extra.d.ts"), "export interface Extra {}")?;
        fs::write(root.join("tsdoc.json"), r#"{"extends":["./tags.json"]}"#)?;
        fs::write(
            root.join("tags.json"),
            r#"{/* JSONC */"tagDefinitions":[{"tagName":"@test","syntaxKind":"modifier"}]}"#,
        )?;
        let options = TypeScriptOptions {
            manifest,
            entry: None,
            typescript: None,
            tsconfig: None,
            bundle: vec![],
            entry_points: vec![],
        };
        let (_, output) = compile(&options, None, &[], false)?;
        assert!(output.package_documentation.contains("Native package"));
        assert!(output.doc_config.contains_key("test"));
        // Wildcards use the originating file order even when listed second.
        assert_eq!(output.nodes[0].name, "Extra");
        assert_eq!(output.nodes[1].name, "get");
        assert_eq!(output.nodes[2].name, "Utils");
        assert_eq!(output.exports[0].path, ["Extra"]);
        assert_eq!(output.exports[1].path, ["Utils"]);
        assert_eq!(output.exports[2].path, ["Utils", "get"]);
        let client = output.nodes.iter().find(|n| n.name == "Client").unwrap();
        assert_eq!(client.markdown, "Notifications.");
        assert_eq!(client.events[0].name, "change");
        assert_eq!(client.events[0].parameters[0].name, "value");
        assert!(client.events[0].parameters[1].optional);
        assert!(
            client
                .inherited_property_types
                .iter()
                .any(|t| t.text == "Events")
        );
        assert_eq!(
            output
                .nodes
                .iter()
                .filter(|n| n.name == "Merged" && n.merged_with.len() == 1)
                .count(),
            2
        );
        Ok(())
    }
}
