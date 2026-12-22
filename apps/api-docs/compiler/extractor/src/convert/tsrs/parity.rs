//! Compare at the format boundary, keeping the reference compiler explicit.
use super::*;
use grain_model::Release;
use std::{fs, path::PathBuf};

fn options(fixture: &str) -> TypeScriptOptions {
    let workspace = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../..");
    TypeScriptOptions {
        manifest: workspace
            .join("fixtures")
            .join(fixture)
            .join("package.json"),
        entry: None,
        tsconfig: None,
        typescript: Some(workspace.join("node_modules/grain-typescript")),
        bundle: vec![],
        entry_points: vec![],
    }
}

fn compare_sources(options: &TypeScriptOptions) -> Result<CompilerOutput> {
    let (_, native) = compile(options, None, &[], false)?;
    let (_, bridge) = crate::compile_bridge(options, None, &[], false)?;
    let sources = |output: &CompilerOutput| {
        output
            .nodes
            .iter()
            .map(|n| (n.name.clone(), n.source.clone()))
            .collect::<Vec<_>>()
    };
    assert_eq!(sources(&native), sources(&bridge));
    let errors = |output: &CompilerOutput| {
        output
            .diagnostics
            .iter()
            .map(|d| (d.code.clone(), d.source.clone()))
            .collect::<Vec<_>>()
    };
    assert_eq!(errors(&native), errors(&bridge));
    Ok(native)
}

#[test]
fn declaration_sources_and_diagnostics() -> Result<()> {
    let output = compare_sources(&options("typescript-source-map"))?;
    assert_eq!(output.nodes[0].source.file, "src/index.ts");
    assert_eq!(output.diagnostics[0].source.as_ref().unwrap().start[0], 12);
    Ok(())
}

#[test]
fn referenced_declaration_and_inline_map() -> Result<()> {
    let tmp = tempfile::tempdir()?;
    let root = tmp.path();
    let mut opts = options("");
    opts.manifest = root.join("package.json");
    fs::write(
        &opts.manifest,
        r#"{"name":"maps","version":"1.0.0","types":"index.d.ts"}"#,
    )?;
    fs::write(root.join("index.d.ts"), "export * from './sub.js';")?;
    fs::create_dir(root.join("src"))?;
    let source = root.join("src/real file.ts");
    fs::write(&source, "export interface Foo {}")?;
    let map =
        r#"{"version":3,"sources":["real%20file.ts"],"sourceRoot":"src","mappings":"AAAA,uBAAuB"}"#;
    let file = root.join("sub.d.ts");
    fs::write(&file, "export interface Foo {}")?;
    fs::write(root.join("sub.d.ts.map"), map)?;
    assert_eq!(
        compare_sources(&opts)?.nodes[0].source.file,
        "src/real file.ts"
    );
    // A generated declaration can span mappings emitted out of source order.
    fs::write(
        root.join("sub.d.ts.map"),
        map.replace("AAAA,uBAAuB", "AAAC,uBAAD"),
    )?;
    assert_eq!(compare_sources(&opts)?.nodes[0].source.file, "sub.d.ts");
    fs::remove_file(root.join("sub.d.ts.map"))?;
    let data = percent_encoding::utf8_percent_encode(map, percent_encoding::NON_ALPHANUMERIC);
    fs::write(
        file,
        format!("export interface Foo {{}}\n//# sourceMappingURL=data:application/json,{data}"),
    )?;
    assert_eq!(
        compare_sources(&opts)?.nodes[0].source.file,
        "src/real file.ts"
    );
    fs::remove_file(source)?;
    assert_eq!(compare_sources(&opts)?.nodes[0].source.file, "sub.d.ts");
    Ok(())
}

fn compare_rollup(opts: &TypeScriptOptions) -> Result<()> {
    let (_, native) = compile(opts, None, &[], true)?;
    let (_, bridge) = crate::compile_bridge(opts, None, &[], true)?;
    for tier in [
        Release::Public,
        Release::Beta,
        Release::Alpha,
        Release::Internal,
    ] {
        for quiet in [false, true] {
            assert_eq!(
                crate::rollup::render(&native, tier, quiet)?,
                crate::rollup::render(&bridge, tier, quiet)?
            );
        }
    }
    Ok(())
}

#[test]
fn release_rollups() -> Result<()> {
    compare_rollup(&options("typescript-rollup"))
}

#[test]
fn module_forms_and_bundling() -> Result<()> {
    let mut opts = options("typescript-bundle");
    compare_rollup(&opts)?;
    opts.bundle.push("@grain/*".into());
    compare_rollup(&opts)?;
    opts.bundle.clear();
    opts.entry = Some(opts.manifest.with_file_name("types/cjs.d.cts"));
    compare_rollup(&opts)
}

#[test]
fn native_session_revalidates_resolution_maps_and_configuration() -> Result<()> {
    let tmp = tempfile::tempdir()?;
    let root = tmp.path();
    let mut opts = options("");
    opts.manifest = root.join("package.json");
    fs::write(
        &opts.manifest,
        r#"{"name":"native-session","version":"1.0.0","types":"index.d.ts"}"#,
    )?;
    fs::write(
        root.join("tsconfig.json"),
        r#"{"compilerOptions":{"lib":["es5"],"types":[]}}"#,
    )?;
    let entry = root.join("index.d.ts");
    let dep = root.join("dep.d.ts");
    fs::write(&entry, "export * from './dep.js';")?;
    let mut session = crate::TypeScriptSession::new(TypeScriptOptions {
        typescript: None,
        ..opts.clone()
    })?;
    let check = |session: &mut crate::TypeScriptSession| -> Result<()> {
        let first = session.extract()?;
        assert!(!first.reused && !first.compiler_reused);
        let (id, fresh) = compile(&opts, None, &[], false)?;
        assert_eq!(
            serde_json::to_vec(&first.extraction.package)?,
            serde_json::to_vec(&super::super::convert(id, fresh))?
        );
        let next = session.extract()?;
        assert!(next.reused && Arc::ptr_eq(&first.extraction, &next.extraction));
        Ok(())
    };
    check(&mut session)?;
    fs::write(&dep, "export interface Foo {}")?;
    check(&mut session)?;
    let modified = fs::metadata(&dep)?.modified()?;
    fs::write(&dep, "export interface Bar {}")?;
    fs::File::options()
        .write(true)
        .open(&dep)?
        .set_modified(modified)?;
    check(&mut session)?;
    fs::write(
        root.join("dep.d.ts.map"),
        r#"{"version":3,"sources":["original.ts"],"mappings":"AAAA,uBAAuB"}"#,
    )?;
    check(&mut session)?;
    fs::write(root.join("original.ts"), "export interface Bar {}")?;
    check(&mut session)?;
    fs::write(
        root.join("tsconfig.json"),
        r#"{"extends":"./base.json","compilerOptions":{"lib":["es5"],"types":[]}}"#,
    )?;
    fs::write(
        root.join("base.json"),
        r#"{"compilerOptions":{"strict":true}}"#,
    )?;
    check(&mut session)?;
    fs::write(
        root.join("base.json"),
        r#"{"compilerOptions":{"strict":false}}"#,
    )?;
    check(&mut session)?;
    fs::write(root.join("tsdoc.json"), r#"{"extends":["./custom.json"]}"#)?;
    fs::write(root.join("custom.json"), "{}")?;
    check(&mut session)?;
    fs::write(
        root.join("custom.json"),
        r#"{"supportForTags":{"@custom":true}}"#,
    )?;
    check(&mut session)?;
    fs::write(root.join("pnpm-lock.yaml"), "lockfileVersion: 9")?;
    check(&mut session)?;
    assert!(!session.refresh()?.reused);
    session.close();
    check(&mut session)?;
    fs::remove_file(&entry)?;
    assert!(session.extract().is_err());
    fs::write(&entry, "export * from './dep.js';")?;
    check(&mut session)
}

#[cfg(unix)]
#[test]
fn session_does_not_follow_source_maps_outside_package() -> Result<()> {
    use std::os::unix::fs::symlink;
    let dir = tempfile::tempdir()?;
    let root = dir.path().join("pkg");
    fs::create_dir(&root)?;
    let manifest = root.join("package.json");
    fs::write(
        &manifest,
        r#"{"name":"symlinks","version":"1.0.0","types":"index.d.ts"}"#,
    )?;
    fs::write(
        root.join("tsconfig.json"),
        r#"{"compilerOptions":{"lib":["es5"],"types":[]}}"#,
    )?;
    fs::write(root.join("index.d.ts"), "export interface Foo {}")?;
    let map = r#"{"version":3,"sources":["source.ts"],"mappings":"AAAA,uBAAuB"}"#;
    let sidecar = root.join("index.d.ts.map");
    fs::write(&sidecar, map)?;
    let inside = root.join("inside.ts");
    let outside = dir.path().join("outside.ts");
    let link = root.join("source.ts");
    fs::write(&inside, "export interface Foo {}")?;
    fs::copy(&inside, &outside)?;
    symlink(&inside, &link)?;
    let mut session = crate::TypeScriptSession::new(TypeScriptOptions {
        manifest,
        typescript: None,
        ..options("")
    })?;
    let mut mapped = |expected: &str| -> Result<()> {
        let value = session.extract()?;
        assert!(!value.reused);
        assert_eq!(
            value.extraction.package.symbols[0]
                .source
                .as_ref()
                .unwrap()
                .file,
            expected
        );
        assert!(session.extract()?.reused);
        Ok(())
    };
    mapped("source.ts")?;
    fs::remove_file(&link)?;
    symlink(&outside, &link)?;
    mapped("index.d.ts")?;
    fs::remove_file(&link)?;
    symlink(&inside, &link)?;
    fs::write(&sidecar, "broken map")?;
    mapped("index.d.ts")?;
    let outside_map = dir.path().join("external.map");
    fs::write(&outside_map, map)?;
    fs::remove_file(&sidecar)?;
    symlink(&outside_map, &sidecar)?;
    mapped("index.d.ts")
}

#[test]
fn default_import_and_reexported_namespace_references() -> Result<()> {
    let tmp = tempfile::tempdir()?;
    let root = tmp.path();
    let mut opts = options("");
    opts.manifest = root.join("package.json");
    fs::write(
        &opts.manifest,
        r#"{"name":"consumer","version":"1.0.0","types":"index.d.ts"}"#,
    )?;
    let dep = root.join("node_modules/example");
    fs::create_dir_all(&dep)?;
    fs::write(
        dep.join("package.json"),
        r#"{"name":"example","version":"1.0.0","types":"index.d.ts"}"#,
    )?;
    fs::write(
        dep.join("index.d.ts"),
        "export default class Device {} export * as api from './api.js';",
    )?;
    fs::write(dep.join("api.d.ts"), "export interface Options {}")?;
    fs::write(
        root.join("index.d.ts"),
        "import Client, { api } from 'example'; export declare function open(opts: api.Options): Client;",
    )?;
    let (_, native) = compile(&opts, None, &[], false)?;
    let (_, bridge) = crate::compile_bridge(&opts, None, &[], false)?;
    let refs = |output: &CompilerOutput| {
        output
            .nodes
            .iter()
            .find(|n| n.name == "open")
            .unwrap()
            .references
            .clone()
    };
    assert!(!refs(&native).is_empty());
    assert!(refs(&native) == refs(&bridge));
    Ok(())
}

#[test]
fn registry_reference_preserves_symbols_without_diagnostics() -> Result<()> {
    let opts = options("typescript-source-map");
    let (id, full) = compile(&opts, None, &[], false)?;
    assert!(!full.diagnostics.is_empty());
    let (reference_id, reference) =
        compile_package(&opts, None, &[], false, &Inputs::default(), false)?;
    assert!(reference.diagnostics.is_empty());
    let full = super::super::convert(id, full);
    let reference = super::super::convert(reference_id, reference);
    assert_eq!(
        serde_json::to_vec(&reference.symbols)?,
        serde_json::to_vec(&full.symbols)?
    );
    assert_eq!(
        serde_json::to_vec(&reference.exports)?,
        serde_json::to_vec(&full.exports)?
    );
    Ok(())
}
