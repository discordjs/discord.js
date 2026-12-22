use std::{
    fs,
    path::{Component, Path, PathBuf},
};

use anyhow::{Context, Result, ensure};
use grain_model::{Ecosystem, EntryPoint, PackageId};
use serde::Deserialize;
use serde_json::Value;

use crate::TypeScriptEntry;

#[derive(Deserialize)]
pub struct TypeScriptManifest {
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    version: String,
    #[serde(default)]
    pub private: bool,
    types: Option<PathBuf>,
    typings: Option<PathBuf>,
    #[serde(default)]
    exports: Value,
}

impl TypeScriptManifest {
    pub fn read(path: &Path) -> Result<Self> {
        let input = fs::read(path).with_context(|| format!("open {}", path.display()))?;
        serde_json::from_slice(&input).with_context(|| format!("read {}", path.display()))
    }

    pub(super) fn coordinate(&self) -> Result<PackageId> {
        ensure!(
            !self.name.is_empty() && !self.version.is_empty(),
            "TypeScript package needs a name and version"
        );
        Ok(PackageId::new(Ecosystem::Npm, &self.name, &self.version))
    }

    /// Find the advertised root declaration or the conventional index.d.ts.
    /// An advertised entry can be absent on disk until the package is built.
    pub fn declaration_entry(&self, manifest: &Path) -> Option<PathBuf> {
        let root_export = self.exports.get(".").unwrap_or(&self.exports);
        self.types
            .as_deref()
            .or(self.typings.as_deref())
            .or_else(|| root_declaration(root_export))
            .map(|entry| manifest.with_file_name(entry))
            .or_else(|| {
                let entry = manifest.with_file_name("index.d.ts");
                entry.is_file().then_some(entry)
            })
    }

    pub fn named_entries(&self, manifest: &Path) -> Result<Vec<TypeScriptEntry>> {
        let Some(root) = manifest.parent() else {
            return Ok(Vec::new());
        };
        let mut entries = Vec::new();
        if let Some(routes) = self
            .exports
            .as_object()
            .filter(|routes| routes.keys().any(|key| key.starts_with('.')))
        {
            for (path, value) in routes {
                if path == "." || path.starts_with("./") {
                    collect_entries(root, path, value, &mut Vec::new(), &mut entries)?;
                }
            }
        } else {
            collect_entries(root, ".", &self.exports, &mut Vec::new(), &mut entries)?;
        }
        entries.sort_by(|a, b| a.route.cmp(&b.route));
        entries.dedup_by(|a, b| a.route == b.route);
        Ok(entries)
    }
}

fn collect_entries(
    root: &Path,
    route: &str,
    value: &Value,
    conditions: &mut Vec<String>,
    entries: &mut Vec<TypeScriptEntry>,
) -> Result<()> {
    if let Some(path) = value.as_str().and_then(|path| path.strip_prefix("./"))
        && is_declaration(Path::new(path))
        && Path::new(path)
            .components()
            .all(|part| matches!(part, Component::Normal(_)))
    {
        if route == "." && conditions.is_empty() {
            return Ok(());
        }
        let add = |path, file| TypeScriptEntry {
            route: EntryPoint {
                path,
                conditions: conditions.clone(),
            },
            file,
        };
        if let (Some((route_prefix, route_suffix)), Some((prefix, suffix))) =
            (route.split_once('*'), path.split_once('*'))
        {
            let directory = root
                .join(format!("{prefix}_"))
                .parent()
                .expect("entry pattern directory")
                .to_owned();
            if directory.is_dir() {
                let mut files = Vec::new();
                files_under(&directory, &mut files)?;
                for file in files {
                    let relative = file
                        .strip_prefix(root)?
                        .to_string_lossy()
                        .replace(std::path::MAIN_SEPARATOR, "/");
                    if let Some(value) = relative
                        .strip_prefix(prefix)
                        .and_then(|value| value.strip_suffix(suffix))
                    {
                        entries.push(add(format!("{route_prefix}{value}{route_suffix}"), file));
                    }
                }
            }
        } else if !path.contains('*') && !route.contains('*') {
            entries.push(add(route.to_owned(), root.join(path)));
        }
    } else if let Some(variants) = value.as_object() {
        for (condition, variant) in variants {
            if condition.starts_with('.') {
                continue;
            }
            if condition != "types" {
                conditions.push(condition.clone());
            }
            collect_entries(root, route, variant, conditions, entries)?;
            if condition != "types" {
                conditions.pop();
            }
        }
    } else if let Some(alternatives) = value.as_array() {
        // A conditional export array is ordered by fallback priority.
        let mut fallback = None;
        for variant in alternatives {
            let mut candidate = Vec::new();
            collect_entries(root, route, variant, conditions, &mut candidate)?;
            if candidate.iter().any(|entry| entry.file.is_file()) {
                entries.extend(candidate.into_iter().filter(|entry| entry.file.is_file()));
                return Ok(());
            }
            if fallback.is_none() && !candidate.is_empty() {
                fallback = Some(candidate);
            }
        }
        entries.extend(fallback.into_iter().flatten());
    }
    Ok(())
}

fn files_under(directory: &Path, output: &mut Vec<PathBuf>) -> Result<()> {
    for entry in fs::read_dir(directory)? {
        let entry = entry?;
        let kind = entry.file_type()?;
        if kind.is_dir() {
            files_under(&entry.path(), output)?;
        } else if kind.is_file() && is_declaration(&entry.path()) {
            output.push(entry.path());
        }
    }
    Ok(())
}

fn root_declaration(value: &Value) -> Option<&Path> {
    if let Some(path) = value
        .as_str()
        .map(Path::new)
        .filter(|path| is_declaration(path))
    {
        return Some(path);
    }
    for condition in ["types", "node", "import", "require", "default"] {
        if let Some(path) = value.get(condition).and_then(root_declaration) {
            return Some(path);
        }
    }
    value.as_array()?.iter().find_map(root_declaration)
}

pub(super) fn is_declaration(path: &Path) -> bool {
    path.file_name()
        .and_then(|name| name.to_str())
        .is_some_and(|name| {
            [".d.ts", ".d.mts", ".d.cts"]
                .iter()
                .any(|extension| name.ends_with(extension))
        })
}
