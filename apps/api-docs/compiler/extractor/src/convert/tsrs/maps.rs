//! Translate declaration coordinates after discovery, without changing the
//! declaration paths used for ownership, references, or template edits.
use super::*;
use percent_encoding::percent_decode_str;
use std::path::PathBuf;
use tsrs_sourcemap::{Mapping, decode_mappings};
use url::Url;

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct Raw {
    version: u32,
    source_root: Option<String>,
    sources: Vec<String>,
    mappings: String,
}

struct Map {
    sources: Vec<Option<String>>,
    segments: Vec<Mapping>,
}

impl Map {
    fn load(fs: &Inputs, root: &Path, file: File, inputs: &mut Vec<PathBuf>) -> Option<Self> {
        let path = Path::new(file.file_name());
        let base = Url::from_file_path(path).ok()?;
        let reference = file.text().trim_end().lines().next_back().and_then(|line| {
            let (before, suffix) = line.rsplit_once("sourceMappingURL=")?;
            let before = before.trim_end();
            (before.ends_with("//#") || before.ends_with("//@")).then_some(suffix)
        });
        let (base, bytes) = if let Some(data) = reference.and_then(|s| s.strip_prefix("data:")) {
            let (header, payload) = data.split_once(',')?;
            let bytes = if header.ends_with(";base64") {
                tsrs_sourcemap::base64_std_decode_string(payload)?
            } else {
                percent_decode_str(payload).collect()
            };
            (base, bytes)
        } else {
            let url = match reference {
                Some(reference) => base.join(reference).ok()?,
                None => Url::from_file_path(path.with_added_extension("map")).ok()?,
            };
            let map = url.to_file_path().ok()?;
            let path = owned(fs, root, map, inputs)?;
            (url, fs.read_file(&path.to_string_lossy())?.into_bytes())
        };
        let raw: Raw = serde_json::from_slice(&bytes).ok()?;
        if raw.version != 3 {
            return None;
        }
        let base = match raw.source_root.filter(|s| !s.is_empty()) {
            Some(prefix) => base
                .join(&format!("{}/", prefix.trim_end_matches('/')))
                .ok()?,
            None => base,
        };
        let sources: Vec<_> = raw
            .sources
            .iter()
            .map(|source| {
                let path = base.join(source).ok()?.to_file_path().ok()?;
                let path = owned(fs, root, path, inputs)?;
                Some(
                    path.strip_prefix(root)
                        .ok()?
                        .to_string_lossy()
                        .replace('\\', "/"),
                )
            })
            .collect();
        if sources.iter().all(Option::is_none) {
            return None;
        }
        let mut decoder = decode_mappings(&raw.mappings);
        let segments: Vec<_> = decoder.values().collect();
        if decoder.error().is_some() || !segments.is_sorted_by_key(position) {
            return None;
        }
        Some(Self { sources, segments })
    }

    fn lookup(&self, point: [u64; 2]) -> Option<(&str, [u64; 2])> {
        // The bridge chooses the next segment between exact UTF-16 positions.
        let index = self
            .segments
            .partition_point(|segment| position(segment) < point);
        let segment = self.segments.get(index)?;
        let file = self
            .sources
            .get(segment.source_index.get()? as usize)?
            .as_deref()?;
        Some((
            file,
            [
                u64::from(segment.source_line?) + 1,
                u64::from(segment.source_character?) + 1,
            ],
        ))
    }
}

fn position(segment: &Mapping) -> [u64; 2] {
    [
        u64::from(segment.generated_line) + 1,
        u64::from(segment.generated_character) + 1,
    ]
}

fn owned(fs: &Inputs, root: &Path, path: PathBuf, inputs: &mut Vec<PathBuf>) -> Option<PathBuf> {
    let local = |p: &Path| {
        p.strip_prefix(root)
            .is_ok_and(|rel| !rel.iter().any(|part| part == "node_modules"))
    };
    if !local(&path) {
        return None;
    }
    inputs.push(path.clone());
    let real = fs.canonicalize(&path).ok()?;
    (local(&real) && fs.file_exists(&real.to_string_lossy())).then_some(path)
}

pub(super) fn apply(
    fs: &Inputs,
    reader: &mut Reader<'_>,
    root: &Path,
    diagnostics: &mut [Diagnostic],
    inputs: &mut Vec<PathBuf>,
) {
    let mut maps = HashMap::new();
    for (&file, name) in &reader.roots {
        if !reader.external.contains_key(&file)
            && crate::manifest::is_declaration(Path::new(name))
            && let Some(map) = Map::load(fs, root, file, inputs)
        {
            maps.insert(name.as_str(), map);
        }
    }
    let sources = reader.nodes.iter_mut().map(|node| &mut node.source).chain(
        diagnostics
            .iter_mut()
            .filter_map(|diag| diag.source.as_mut()),
    );
    for source in sources {
        if let Some(map) = maps.get(source.file.as_str())
            && let Some((file, start)) = map.lookup(source.start)
            && let Some((end_file, end)) = map.lookup(source.end)
            && file == end_file
            && start <= end
        {
            source.file = file.into();
            source.start = start;
            source.end = end;
        }
    }
}
