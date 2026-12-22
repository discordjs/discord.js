//! Read local TSDoc configuration using the compiler's JSONC parser.
use super::*;
use serde_json::{Value, json};
use std::{collections::HashSet, path::PathBuf};

pub(super) fn load(
    inputs: &Inputs,
    path: &Path,
    active: &mut HashSet<PathBuf>,
) -> Result<BTreeMap<String, docs::TagRule>> {
    let path = inputs.canonicalize(path)?;
    ensure!(
        active.insert(path.clone()),
        "cyclic TSDoc configuration at {}",
        path.display()
    );
    let dir = path.parent().context("missing configuration directory")?;
    let name = path.to_string_lossy();
    let (value, errors) = tsrs_tsoptions::parse_config_file_text_to_json(
        &name,
        Default::default(),
        &inputs
            .read_file(&name)
            .with_context(|| format!("read {name}"))?,
    );
    ensure!(errors.is_empty(), "invalid TSDoc configuration at {name}");
    let config: Value = serde_json::from_str(&tsrs_tsoptions::stringify_json(&value))?;
    let mut tags = BTreeMap::new();
    for base in config["extends"].as_array().into_iter().flatten() {
        let spec = base.as_str().context("invalid TSDoc extends")?;
        let file = if spec.starts_with('.') || Path::new(spec).is_absolute() {
            dir.join(spec)
        } else {
            dir.ancestors()
                .map(|d| d.join("node_modules").join(spec))
                .find(|file| inputs.file_exists(&file.to_string_lossy()))
                .with_context(|| format!("cannot resolve TSDoc configuration {spec}"))?
        };
        tags.extend(load(inputs, &file, active)?);
    }
    for tag in config["tagDefinitions"].as_array().into_iter().flatten() {
        let key = tag["tagName"]
            .as_str()
            .and_then(|s| s.strip_prefix('@'))
            .context("invalid TSDoc tag")?;
        ensure!(
            key.starts_with(|c: char| c.is_ascii_alphabetic())
                && key.bytes().all(|c| c.is_ascii_alphanumeric()),
            "invalid TSDoc tag {key}"
        );
        let mut tag = tag.clone();
        tag["supported"] = json!(true);
        tags.insert(key.into(), serde_json::from_value(tag)?);
    }
    for (key, supported) in config["supportForTags"].as_object().into_iter().flatten() {
        let key = key.trim_start_matches('@');
        let mut tag = serde_json::to_value(tags.get(key))?;
        tag["supported"] = supported.clone();
        tags.insert(key.into(), serde_json::from_value(tag)?);
    }
    active.remove(&path);
    Ok(tags)
}
