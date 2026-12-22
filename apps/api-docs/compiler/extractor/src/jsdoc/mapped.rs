use super::SourceDocs;
use anyhow::Result;
use std::{collections::BTreeMap, fs, path::Path};

/// Fill gaps from package-owned JS locations resolved by the declaration mapper.
/// Record every source read so a changed comment invalidates cached extractions.
pub fn enrich_mapped(extraction: &mut grain_core::Extraction, manifest: &Path) -> Result<()> {
    let manifest = manifest.canonicalize()?;
    let root = manifest.parent().expect("manifest file");
    enrich_sources(&mut extraction.package, &BTreeMap::new(), |relative| {
        let path = root.join(relative).canonicalize().ok()?;
        let owned = path.strip_prefix(root).ok()?;
        if owned.iter().any(|part| part == "node_modules") || !path.is_file() {
            return None;
        }
        extraction.inputs.paths.push(path.clone());
        fs::read_to_string(path).ok()
    });
    Ok(())
}

pub(crate) fn enrich_sources(
    package: &mut grain_model::Package,
    classes: &BTreeMap<String, Option<String>>,
    mut read: impl FnMut(&str) -> Option<String>,
) {
    // Parse each source once and release its AST before opening the next one.
    let mut groups = BTreeMap::<String, Vec<_>>::new();
    for symbol in &mut package.symbols {
        let docs = &symbol.documentation;
        if !docs.summary.is_empty()
            || !docs.markdown.is_empty()
            || !docs.content.is_empty()
            || !docs.sections.is_empty()
            || docs.inherit.is_some()
        {
            continue;
        }
        let Some(source) = &symbol.source else {
            continue;
        };
        let mapped = matches!(
            Path::new(&source.file).extension().and_then(|s| s.to_str()),
            Some("js" | "cjs" | "mjs")
        );
        let file = if mapped {
            source.file.clone()
        } else if let [owner, _] = symbol.path.as_slice()
            && let Some(Some(file)) = classes.get(owner)
        {
            file.clone()
        } else {
            continue;
        };
        if file.contains([':', '\\', '\0'])
            || file
                .split('/')
                .any(|s| matches!(s, "" | ".." | "." | "node_modules"))
        {
            continue;
        }
        groups.entry(file).or_default().push((symbol, mapped));
    }
    for (name, rows) in groups {
        let Some(source) = read(&name) else { continue };
        if !source.contains("/**") {
            continue;
        }
        let mut docs = SourceDocs::default();
        docs.parse(&name, &source);
        for (symbol, mapped) in rows {
            let Some(comment) = docs.declarations.get(&symbol.path.join(".")) else {
                continue;
            };
            if mapped && symbol.source.as_ref().unwrap().start[0] != comment.declaration_line as u64
            {
                continue;
            }
            if comment.internal || comment.markdown.is_empty() {
                continue;
            }
            comment.apply(&mut symbol.documentation);
            symbol.extensions.insert(
                "jsdoc".into(),
                serde_json::json!({"source":{"file":name,"line":comment.line}}),
            );
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{TypeScriptExtractor, TypeScriptOptions};
    use grain_core::Extractor;

    #[test]
    fn follows_declaration_maps_only_when_requested() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let root = dir.path();
        let manifest = root.join("package.json");
        fs::write(
            &manifest,
            r#"{"name":"sample","version":"1.0.0","types":"index.d.ts"}"#,
        )?;
        fs::write(
            root.join("index.d.ts"),
            "export declare function send(): void;\n//# sourceMappingURL=index.d.ts.map",
        )?;
        fs::write(
            root.join("index.d.ts.map"),
            r#"{"version":3,"sources":["source.js"],"mappings":"AACA,qCAAkB"}"#,
        )?;
        let source = root.join("source.js");
        fs::write(
            &source,
            "/** Send a {@link Message}. */\nexport function send() {}",
        )?;
        let opts = TypeScriptOptions {
            manifest: manifest.clone(),
            entry: None,
            tsconfig: None,
            typescript: None,
            bundle: vec![],
            entry_points: vec![],
        };
        let mut extraction = TypeScriptExtractor.extract(&opts)?;
        let first = |e: &grain_core::Extraction| {
            e.package
                .symbols
                .iter()
                .find(|s| s.name == "send")
                .unwrap()
                .documentation
                .summary
                .clone()
        };
        assert_eq!(first(&extraction), "");
        enrich_mapped(&mut extraction, &manifest)?;
        assert_eq!(first(&extraction), "Send a Message.");
        assert!(extraction.inputs.paths.contains(&source.canonicalize()?));
        fs::write(&source, "/** Changed. */\nexport function send() {}")?;
        enrich_mapped(&mut extraction, &manifest)?;
        assert_eq!(first(&extraction), "Send a Message.");
        for comment in [
            "/** Wrong line. */\n\nexport function send() {}",
            "/** Hidden. @internal */\nexport function send() {}",
            "/** Unrelated. */\nexport function other() {}",
        ] {
            fs::write(&source, comment)?;
            let mut next = TypeScriptExtractor.extract(&opts)?;
            enrich_mapped(&mut next, &manifest)?;
            assert_eq!(first(&next), "");
        }
        fs::remove_file(source)?;
        let mut next = TypeScriptExtractor.extract(&opts)?;
        enrich_mapped(&mut next, &manifest)?;
        assert_eq!(first(&next), "");
        Ok(())
    }
}
