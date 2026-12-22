use std::collections::{BTreeMap, HashMap};

use grain_model::{PackageId, SymbolId};

use super::Node;

pub(crate) struct Identity {
    pub(super) path: Vec<String>,
    pub(super) id: SymbolId,
    pub(super) overload: Option<u32>,
    pub(crate) variant: Option<String>,
}

pub(super) fn identities(package: &PackageId, nodes: &[Node]) -> Vec<Identity> {
    let mut scoped = HashMap::<(Vec<String>, &str), Vec<usize>>::with_capacity(nodes.len());
    for (index, node) in nodes.iter().enumerate() {
        let mut path = vec![node.name.clone()];
        let mut parent = node.parent;
        while let Some(index) = parent {
            let node = &nodes[index];
            path.push(node.name.clone());
            parent = node.parent;
        }
        path.reverse();
        scoped.entry((path, &node.kind)).or_default().push(index);
    }
    // Most paths are unique. Only collisions need binding order to distinguish
    // overloads from variants. Fill by source index to preserve compiler order.
    let mut result: Vec<Option<Identity>> = (0..nodes.len()).map(|_| None).collect();
    for ((path, kind), indices) in scoped {
        if let [index] = indices.as_slice() {
            result[*index] = Some(Identity {
                id: package.symbol_id(&path, kind, None),
                path,
                overload: None,
                variant: None,
            });
            continue;
        }
        let mut bindings = BTreeMap::<usize, Vec<usize>>::new();
        for index in indices {
            bindings
                .entry(nodes[index].binding.unwrap_or(index))
                .or_default()
                .push(index);
        }
        let mut variants = BTreeMap::new();
        for (view, files) in bindings.into_values().enumerate() {
            let origin = &nodes[files[0]].source;
            // Distinct import and require bindings can map back to the same
            // source position. Keep the original ID for the first variant and
            // disambiguate repeats in binding order, independently of overloads.
            let variant = (view > 0).then(|| {
                let location = format!("{}:{}:{}", origin.file, origin.start[0], origin.start[1]);
                let count = variants
                    .entry((&origin.file, origin.start))
                    .or_insert(0usize);
                *count += 1;
                if *count == 1 {
                    location
                } else {
                    format!("{location}:binding-{count}")
                }
            });
            for (position, &index) in files.iter().enumerate() {
                let overload = (files.len() > 1).then_some((position + 1) as u32);
                let discriminator = match (&variant, overload) {
                    (Some(origin), Some(position)) => Some(format!("{origin}:{position}")),
                    (None, Some(position)) => Some(position.to_string()),
                    (origin, None) => origin.clone(),
                };
                result[index] = Some(Identity {
                    id: package.symbol_id(&path, kind, discriminator.as_deref()),
                    overload,
                    variant: variant.clone(),
                    path: path.clone(),
                });
            }
        }
    }
    result.into_iter().map(Option::unwrap).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use grain_model::Ecosystem;
    use serde_json::json;

    #[test]
    fn mapped_bindings_keep_distinct_ids_and_overload_groups() {
        let package = PackageId::new(Ecosystem::Npm, "mapped", "1.0.0");
        let node = |file: &str, binding: usize| -> Node {
            serde_json::from_value(json!({
                "name": "query", "kind": "function", "binding": binding,
                "source": { "file": file, "start": [14, 6], "end": [17, 6] },
                "visibility": "public", "signature": { "text": "function query(): void;" },
                "markdown": "", "references": []
            }))
            .unwrap()
        };
        let nodes = [
            node("a.ts", 0),
            node("b.ts", 1),
            node("b.ts", 1),
            node("a.ts", 3),
            node("b.ts", 4),
            node("b.ts", 4),
            node("b.ts", 6),
        ];
        let ids = identities(&package, &nodes);
        let distinct: std::collections::BTreeSet<_> = ids.iter().map(|i| &i.id).collect();
        assert_eq!(distinct.len(), nodes.len());
        assert_eq!(ids[0].variant, None);
        assert_eq!(ids[1].variant.as_deref(), Some("b.ts:14:6"));
        assert_eq!(ids[3].variant.as_deref(), Some("a.ts:14:6"));
        assert_eq!(ids[4].variant, ids[5].variant);
        assert_ne!(ids[1].variant, ids[4].variant);
        assert_eq!((ids[4].overload, ids[5].overload), (Some(1), Some(2)));
        assert_eq!(ids[6].overload, None);
    }
}
