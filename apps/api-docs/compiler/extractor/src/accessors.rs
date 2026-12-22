use std::collections::{BTreeMap, BTreeSet};

use grain_model::{Diagnostic, Package, Reference, Severity, SymbolId};
use serde_json::json;

use crate::convert::{Identity, Node};

pub(super) fn collapse(package: &mut Package, nodes: &[Node], identities: &[Identity]) {
    let mut groups = BTreeMap::new();
    for (index, (symbol, node)) in package.symbols.iter().zip(nodes).enumerate() {
        if matches!(symbol.kind.as_str(), "getter" | "setter") {
            let group: &mut Vec<usize> = groups
                .entry((symbol.path.clone(), node.parent, node.is_static))
                .or_default();
            group.push(index);
        }
    }
    if groups.is_empty() {
        return;
    }
    let mut updated = BTreeMap::new();
    let mut removed = BTreeSet::new();
    let mut property_ids: BTreeSet<_> = package
        .symbols
        .iter()
        .filter(|symbol| symbol.kind == "property")
        .map(|symbol| symbol.id.clone())
        .collect();
    for ((path, _, is_static), indices) in groups {
        let mut getter = None;
        let mut setter = None;
        for index in indices {
            if package.symbols[index].kind == "getter" {
                getter = Some(index);
            } else {
                setter = Some(index);
            }
        }
        let Some(index) = getter.or(setter) else {
            continue;
        };
        let get = getter.map(|index| package.symbols[index].clone());
        let set = setter.map(|index| package.symbols[index].clone());
        let discriminator = match (&identities[index].variant, is_static) {
            (Some(origin), true) => Some(format!("{origin}:static")),
            (None, true) => Some("static".to_owned()),
            (origin, false) => origin.clone(),
        };
        let mut id = package
            .id
            .symbol_id(&path, "property", discriminator.as_deref());
        // Bundled declarations can share a member path with a declared property.
        // Accessor identities were assigned before both were represented as properties.
        if !property_ids.insert(id.clone()) {
            let source = &nodes[index].source;
            let origin = format!("{}:{}:{}", source.file, source.start[0], source.start[1]);
            for collision in 0.. {
                let variant = format!("{origin}:{collision}");
                id = package.id.symbol_id(&path, "property", Some(&variant));
                if property_ids.insert(id.clone()) {
                    break;
                }
            }
        }
        for accessor in get.iter().chain(&set) {
            updated.insert(accessor.id.clone(), id.clone());
        }
        if let (Some(_), Some(set)) = (&get, &set)
            && !set.documentation.markdown.is_empty()
        {
            package.diagnostics.push(Diagnostic {
                code: "grain-ts-setter-with-docs".to_owned(),
                severity: Severity::Warning,
                message: format!(
                    "{} has documentation on its setter; place it on the getter",
                    set.name
                ),
                symbol: Some(id.clone()),
                source: set.source.clone(),
            });
        }
        let property = &mut package.symbols[index];
        property.id = id;
        property.kind = "property".to_owned();
        property.overload = None;
        property.signature.text = get
            .iter()
            .chain(&set)
            .map(|item| item.signature.text.as_str())
            .collect::<Vec<_>>()
            .join("\n");
        property.signature.excerpt_references.clear();
        let mut offset = 0;
        for item in get.iter().chain(&set) {
            property.signature.excerpt_references.extend(
                item.signature
                    .excerpt_references
                    .iter()
                    .cloned()
                    .map(|mut link| {
                        if let Some(span) = &mut link.span {
                            *span = span.map(|position| position + offset);
                        }
                        link
                    }),
            );
            offset += item.signature.text.len() + 1;
        }
        property.signature.result = get
            .as_ref()
            .and_then(|item| item.signature.result.clone())
            .or_else(|| {
                set.as_ref().and_then(|item| {
                    item.signature
                        .parameters
                        .first()
                        .map(|parameter| parameter.type_text.clone())
                })
            });
        property.signature.declared_type = property.signature.result_type.take().or_else(|| {
            set.as_ref()
                .and_then(|item| item.signature.parameters.first()?.r#type.clone())
        });
        property.signature.parameters.clear();
        property.signature.references = get
            .iter()
            .chain(&set)
            .flat_map(|item| item.signature.references.iter().cloned())
            .collect::<BTreeSet<_>>()
            .into_iter()
            .collect();
        property.extensions.insert(
            "typescript".to_owned(),
            json!({
                "getter": get.map(|item| item.source),
                "setter": set.map(|item| item.source),
                "static": is_static,
            }),
        );
        if let (Some(_), Some(setter)) = (getter, setter) {
            removed.insert(setter);
        }
    }
    if updated.is_empty() {
        return;
    }
    let mut index = 0;
    package.symbols.retain(|_| {
        let retain = !removed.contains(&index);
        index += 1;
        retain
    });
    for symbol in &mut package.symbols {
        for reference in &mut symbol.signature.references {
            remap(reference, &updated);
        }
        for reference in symbol.signature.contextual_references_mut() {
            remap(reference, &updated);
        }
        for reference in symbol.associated_references_mut() {
            remap(reference, &updated);
        }
    }
    for export in &mut package.exports {
        remap(&mut export.target, &updated);
    }
    let mut keys = BTreeSet::new();
    package.exports.retain(|item| {
        keys.insert((
            item.entry_point.clone(),
            item.path.clone(),
            item.target.clone(),
        ))
    });
    for diagnostic in &mut package.diagnostics {
        if let Some(id) = diagnostic.symbol.as_mut()
            && let Some(new_id) = updated.get(id)
        {
            *id = new_id.clone();
        }
    }
}

fn remap(reference: &mut Reference, ids: &BTreeMap<SymbolId, SymbolId>) {
    if let Some(id) = reference.target.as_mut()
        && let Some(new_id) = ids.get(id)
    {
        *id = new_id.clone();
        reference.kind = Some("property".to_owned());
        reference.overload = None;
    }
}
