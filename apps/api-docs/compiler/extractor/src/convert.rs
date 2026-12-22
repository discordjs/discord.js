mod identity;
#[cfg(feature = "tsrs")]
pub(super) mod tsrs;
use rayon::prelude::*;

use std::collections::BTreeMap;

use grain_core::parse_docs_for_language;

use crate::{accessors, docs, release::ReleasePlan};
use grain_model::{
    Deprecation, Diagnostic, Event, Export, GenericParameter, Heritage, InheritedMember, Package,
    PackageId, Parameter, Reference, Relation, Signature, Source, Symbol, TypeExpression,
    TypeReference, Visibility,
};
use serde::Deserialize;

pub(super) use identity::Identity;
use identity::identities;

#[derive(Deserialize)]
pub(super) struct CompilerOutput {
    #[serde(default)]
    pub(super) input_paths: Vec<std::path::PathBuf>,
    #[serde(default)]
    pub(super) input_discovery_error: Option<String>,
    #[serde(default)]
    entry_points: Vec<Option<grain_model::EntryPoint>>,
    pub(super) nodes: Vec<Node>,
    pub(super) package_documentation: String,
    pub(super) doc_config: BTreeMap<String, docs::TagRule>,
    pub(super) exports: Vec<CompilerExport>,
    pub(super) diagnostics: Vec<Diagnostic>,
}

#[derive(Deserialize)]
pub(super) struct Node {
    pub(super) name: String,
    pub(super) kind: String,
    pub(super) parent: Option<usize>,
    #[serde(default)]
    children: Vec<usize>,
    pub(super) source: Source,
    pub(super) visibility: Visibility,
    #[serde(default)]
    pub(super) is_static: bool,
    pub(super) binding: Option<usize>,
    pub(super) signature: Signature,
    #[serde(default)]
    signature_types: CompilerSignatureTypes,
    pub(super) markdown: String,
    pub(super) references: Vec<CompilerReference>,
    #[serde(default)]
    merged_with: Vec<usize>,
    #[serde(default)]
    events: Vec<CompilerEvent>,
    #[serde(default)]
    inherited_members: Vec<CompilerInheritedMember>,
    #[serde(default)]
    inherited_property_types: Vec<CompilerType>,
    pub(super) template: Option<crate::rollup::Template>,
}

#[derive(Deserialize)]
struct CompilerEvent {
    name: String,
    target: Option<CompilerReference>,
    parameters: Vec<Parameter>,
    parameter_types: Vec<CompilerType>,
}

#[derive(Deserialize)]
#[serde(rename_all = "snake_case")]
enum CompilerInheritedMember {
    Property(CompilerReference, String, usize),
    Method(Box<CompilerMethod>),
}

#[derive(Deserialize)]
struct CompilerMethod {
    target: CompilerReference,
    signature: Signature,
    signature_types: CompilerSignatureTypes,
}

#[derive(Default, Deserialize)]
#[serde(default)]
struct CompilerSignatureTypes {
    excerpt: Option<CompilerType>,
    parameters: Vec<Option<CompilerType>>,
    result: Option<CompilerType>,
    declared: Option<CompilerType>,
    generics: Vec<CompilerGeneric>,
    heritage: Vec<CompilerHeritage>,
}

#[derive(Deserialize)]
struct CompilerGeneric {
    name: String,
    declaration: String,
    binding: Option<usize>,
    bounds: Vec<CompilerType>,
    default: Option<CompilerType>,
}

#[derive(Deserialize)]
struct CompilerHeritage {
    kind: String,
    r#type: CompilerType,
}

#[derive(Clone, Default, Deserialize)]
struct CompilerType {
    text: String,
    references: Vec<CompilerTypeReference>,
}

#[derive(Clone, Deserialize)]
struct CompilerTypeReference {
    spelling: String,
    span: Option<[usize; 2]>,
    reference: CompilerReference,
}

#[derive(Deserialize)]
pub(super) struct CompilerExport {
    entry_index: usize,
    pub(super) path: Vec<String>,
    pub(super) reference: CompilerReference,
    #[serde(default)]
    pub(super) type_only: bool,
    pub(super) binding: Option<crate::rollup::External>,
    pub(super) namespace: Option<Vec<crate::rollup::NamespaceMember>>,
}

#[derive(Clone, PartialEq, Deserialize)]
#[serde(untagged)]
pub(super) enum CompilerReference {
    Local { local: usize },
    External(Box<Reference>),
}

fn expand_exports(
    roots: Vec<CompilerExport>,
    entry_points: &[Option<grain_model::EntryPoint>],
    nodes: &[Node],
    reference: impl Fn(&CompilerReference) -> Reference,
) -> (Vec<Export>, Vec<bool>) {
    let mut exports = Vec::with_capacity(roots.len() + entry_points.len());
    let mut exported = vec![false; nodes.len()];
    // Preserve depth-first order even when multiple routes share a declaration.
    // Use the exposed path, which can differ from the declaration's own path.
    let mut pending = Vec::new();
    let mut ancestors = Vec::new();
    for export in roots {
        let root_depth = export.path.len();
        let entry = &entry_points[export.entry_index];
        pending.push((export.reference, export.path));
        while let Some((target, path)) = pending.pop() {
            if let CompilerReference::Local { local } = target {
                let node = &nodes[local];
                if node.visibility == Visibility::Private || node.kind == "type-parameter" {
                    continue;
                }
                // Namespace re-exports can form cycles. Only exclude ancestors
                // on this path, as siblings may legitimately alias the same node.
                ancestors.truncate(path.len() - root_depth);
                if ancestors.contains(&local) {
                    continue;
                }
                ancestors.push(local);
                exported[local] = true;
                for &child in node.children.iter().rev() {
                    let mut exposed = Vec::with_capacity(path.len() + 1);
                    exposed.extend_from_slice(&path);
                    exposed.push(nodes[child].name.clone());
                    pending.push((CompilerReference::Local { local: child }, exposed));
                }
            }
            exports.push(Export {
                entry_point: entry.clone(),
                path,
                target: reference(&target),
                type_only: export.type_only,
                glob: false,
                generated: false,
                release: None,
                documentation: None,
            });
        }
    }
    (exports, exported)
}

pub(super) fn convert(package: PackageId, mut output: CompilerOutput) -> Package {
    let _timing = grain_core::profile::phase("ts.convert");
    let roots = std::mem::take(&mut output.exports);
    let parallel = output.nodes.len() >= 2048;
    let parse = || {
        let _timing = grain_core::profile::phase("ts.docs_and_releases");
        let parse = |node: &Node| parse_docs_for_language(&node.markdown, "typescript", &[]);
        let parsed: Vec<_> = if parallel {
            output.nodes.par_iter().map(parse).collect()
        } else {
            output.nodes.iter().map(parse).collect()
        };
        let plan = ReleasePlan::with_releases(
            &output,
            parsed
                .iter()
                .map(|docs| docs.releases.first().copied())
                .collect(),
        );
        (parsed, plan)
    };
    let resolve = |identities: &[Identity], value: &CompilerReference| match value {
        CompilerReference::Local { local } => Reference {
            path: identities[*local].path.clone(),
            kind: Some(output.nodes[*local].kind.clone()),
            overload: identities[*local].overload,
            target: Some(identities[*local].id.clone()),
            absolute: true,
            ..Reference::default()
        },
        CompilerReference::External(reference) => reference.as_ref().clone(),
    };

    let index = || {
        let _timing = grain_core::profile::phase("ts.identities_and_exports");
        let identities = identities(&package, &output.nodes);
        let expand = |batch| {
            expand_exports(batch, &output.entry_points, &output.nodes, |value| {
                resolve(&identities, value)
            })
        };
        // Each root owns a depth-first walk. Collect ordered batches so
        // aliases and cycles have exactly the serial expansion order.
        let exports = if parallel && roots.len() >= 1024 {
            let batch = roots.len().div_ceil(rayon::current_num_threads().min(16));
            let parts: Vec<_> = roots.into_par_iter().chunks(batch).map(expand).collect();
            let mut rows = Vec::with_capacity(parts.iter().map(|(rows, _)| rows.len()).sum());
            let mut flags = vec![false; output.nodes.len()];
            for (mut part, mask) in parts {
                rows.append(&mut part);
                for (flag, value) in flags.iter_mut().zip(mask) {
                    *flag |= value;
                }
            }
            (rows, flags)
        } else {
            expand(roots)
        };
        (identities, exports)
    };

    let ((identities, (mut exports, exported)), (parsed, plan)) = if parallel {
        rayon::join(index, parse)
    } else {
        (index(), parse())
    };
    let reference = |value: &CompilerReference| resolve(&identities, value);
    let expression = |entry: &CompilerType| TypeExpression {
        text: entry.text.clone(),
        references: entry
            .references
            .iter()
            .map(|link| TypeReference {
                spelling: link.spelling.clone(),
                span: link.span,
                reference: reference(&link.reference),
            })
            .collect(),
    };
    let mut diagnostics = output.diagnostics;
    for diagnostic in &mut diagnostics {
        if diagnostic.code == "ts4105"
            && let Some(message) = computed_member_message(&diagnostic.message)
        {
            diagnostic.message = message;
        }
    }
    let convert_node = |(index, docs): (usize, grain_core::ParsedDocs)| {
        let mut diagnostics = Vec::new();
        let node = &output.nodes[index];
        let identity = &identities[index];
        plan.check(
            index,
            exported[index],
            node,
            &docs,
            &identity.id,
            &mut diagnostics,
        );
        docs::check(
            &docs,
            &output.doc_config,
            &identity.id,
            Some(&node.source),
            &mut diagnostics,
        );
        let release = plan.effective[index];
        let mut signature = signature_with_types(
            node.signature.clone(),
            &node.signature_types,
            &expression,
            &identities,
        );
        signature.references = node.references.iter().map(reference).collect();
        let events: Vec<_> = node
            .events
            .iter()
            .map(|event| {
                let mut parameters = event.parameters.clone();
                for (parameter, native) in parameters.iter_mut().zip(&event.parameter_types) {
                    parameter.r#type = Some(expression(native));
                }
                Event {
                    name: event.name.clone(),
                    target: event.target.as_ref().map(reference),
                    parameters,
                }
            })
            .collect();
        let inherited_members = node
            .inherited_members
            .iter()
            .map(|member| match member {
                CompilerInheritedMember::Property(target, prefix, type_id) => {
                    let declared = expression(&node.inherited_property_types[*type_id]);
                    InheritedMember {
                        target: reference(target),
                        signature: Some(property_signature(prefix, declared)),
                    }
                }
                CompilerInheritedMember::Method(method) => InheritedMember {
                    target: reference(&method.target),
                    signature: Some(signature_with_types(
                        method.signature.clone(),
                        &method.signature_types,
                        &expression,
                        &identities,
                    )),
                },
            })
            .collect();
        let symbol = Symbol {
            inherited_members,

            id: identity.id.clone(),
            name: node.name.clone(),
            kind: node.kind.clone(),
            path: identity.path.clone(),
            parent: node.parent.map(|parent| identities[parent].id.clone()),
            visibility: node.visibility,
            release,
            hidden: false,
            overload: identity.overload,
            signature,
            documentation: docs.documentation,
            source: Some(node.source.clone()),
            deprecation: docs.deprecated.map(|note| Deprecation {
                since: None,
                note: Some(note),
            }),
            relations: node
                .merged_with
                .iter()
                .map(|&local| ("merged-declaration", local))
                .map(|(kind, local)| Relation {
                    kind: kind.to_owned(),
                    target: reference(&CompilerReference::Local { local }),
                })
                .chain(events.iter().filter_map(|event| {
                    Some(Relation {
                        kind: "emits".to_owned(),
                        target: event.target.clone()?,
                    })
                }))
                .collect(),
            events,
            extensions: BTreeMap::new(),
        };
        (symbol, diagnostics)
    };
    // Indexed collection preserves declaration and diagnostic order across workers.
    let (mut symbols, issues): (Vec<_>, Vec<_>) = if parallel {
        parsed.into_par_iter().enumerate().map(convert_node).unzip()
    } else {
        parsed.into_iter().enumerate().map(convert_node).unzip()
    };
    diagnostics.extend(issues.into_iter().flatten());
    let entry = package.symbol_id(&[], "module", None);
    let package_docs = parse_docs_for_language(&output.package_documentation, "typescript", &[]);
    plan.check_package(&package_docs, &entry, &mut diagnostics);
    docs::check(
        &package_docs,
        &output.doc_config,
        &entry,
        None,
        &mut diagnostics,
    );
    symbols.push(Symbol {
        inherited_members: Vec::new(),
        events: Vec::new(),
        id: entry.clone(),
        name: package.name.clone(),
        kind: "module".to_owned(),
        path: Vec::new(),
        parent: None,
        visibility: Visibility::Public,
        release: Default::default(),
        hidden: false,
        overload: None,
        signature: Signature {
            text: format!("package {}", package.name),
            ..Signature::default()
        },
        documentation: package_docs.documentation,
        source: None,
        deprecation: None,
        relations: Vec::new(),
        extensions: BTreeMap::new(),
    });
    let root = Export {
        entry_point: None,
        path: Vec::new(),
        target: Reference {
            kind: Some("module".to_owned()),
            target: Some(entry.clone()),
            absolute: true,
            ..Reference::default()
        },
        type_only: false,
        glob: false,
        generated: false,
        release: None,
        documentation: None,
    };
    exports.extend(output.entry_points.into_iter().map(|entry_point| Export {
        entry_point,
        ..root.clone()
    }));
    let mut result = Package {
        id: package,
        language: "typescript".to_owned(),
        symbols,
        exports,
        diagnostics,
        extensions: if output.doc_config.is_empty() {
            BTreeMap::new()
        } else {
            BTreeMap::from([(
                "tsdoc".to_owned(),
                serde_json::json!({ "tags": output.doc_config }),
            )])
        },
    };
    accessors::collapse(&mut result, &output.nodes, &identities);
    if parallel {
        output.nodes.into_par_iter().for_each(drop);
    }
    result
}

// Reconstruct the excerpt here instead of sending a second copy of the
// rendered type and every reference over the compiler pipe. Spans are UTF-8.
fn property_signature(prefix: &str, declared: TypeExpression) -> Signature {
    let mut excerpt_references = declared.references.clone();
    for link in &mut excerpt_references {
        if let Some([start, end]) = &mut link.span {
            *start += prefix.len();
            *end += prefix.len();
        }
    }
    Signature {
        text: format!("{prefix}{}", declared.text),
        result: Some(declared.text.clone()),
        declared_type: Some(declared),
        excerpt_references,
        ..Signature::default()
    }
}

fn signature_with_types(
    mut signature: Signature,
    native: &CompilerSignatureTypes,
    expression: &impl Fn(&CompilerType) -> TypeExpression,
    identities: &[Identity],
) -> Signature {
    if let Some(excerpt) = &native.excerpt {
        signature.excerpt_references = expression(excerpt).references;
    }
    signature.result_type = native.result.as_ref().map(expression);
    signature.declared_type = native.declared.as_ref().map(expression);
    signature.generics = native
        .generics
        .iter()
        .map(|parameter| GenericParameter {
            name: parameter.name.clone(),
            kind: "type".to_owned(),
            declaration: parameter.declaration.clone(),
            binding: parameter.binding.map(|local| identities[local].id.clone()),
            bounds: parameter.bounds.iter().map(expression).collect(),
            default: parameter.default.as_ref().map(expression),
        })
        .collect();
    signature.heritage = native
        .heritage
        .iter()
        .map(|edge| Heritage {
            kind: edge.kind.clone(),
            r#type: expression(&edge.r#type),
        })
        .collect();
    for (parameter, native) in signature.parameters.iter_mut().zip(&native.parameters) {
        parameter.r#type = native.as_ref().map(expression);
    }
    signature
}

// TypeScript can print an internal unique-symbol key in TS4105. The numeric
// suffix is program-local and the bridge can replace DEL during transport.
fn computed_member_message(message: &str) -> Option<String> {
    let (before, rest) = message.split_once('\'')?;
    let (key, after) = rest.split_once('\'')?;
    let (name, id) = key
        .strip_prefix(['\u{7f}', '\u{fffd}'])?
        .strip_prefix('@')?
        .rsplit_once('@')?;
    id.parse::<u64>().ok()?;
    Some(format!("{before}'[{name}]'{after}"))
}

#[test]
fn computed_member_diagnostics_hide_program_local_ids() {
    for prefix in ['\u{7f}', '\u{fffd}'] {
        assert_eq!(
            computed_member_message(&format!("member '{prefix}@key@42' is private")).as_deref(),
            Some("member '[key]' is private")
        );
    }
    assert_eq!(computed_member_message("member 'a@b' is private"), None);
}
