use std::collections::BTreeMap;

use grain_core::ParsedDocs;
use grain_model::{Diagnostic, Severity, Source, SymbolId};
use serde::{Deserialize, Serialize};

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct TagRule {
    syntax_kind: Option<Syntax>,
    #[serde(default)]
    allow_multiple: bool,
    supported: bool,
}

#[derive(Clone, Copy, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
enum Syntax {
    Block,
    Modifier,
    Inline,
}

pub(super) fn check(
    docs: &ParsedDocs,
    configured: &BTreeMap<String, TagRule>,
    id: &SymbolId,
    source: Option<&Source>,
    diagnostics: &mut Vec<Diagnostic>,
) {
    let mut found = BTreeMap::new();
    for tag in &docs.tags {
        let mut emit = |code: &str, detail: &str| {
            diagnostics.push(Diagnostic {
                code: format!("grain-doc-{code}"),
                severity: Severity::Warning,
                message: format!("@{} {detail}", tag.name),
                symbol: Some(id.clone()),
                source: source.cloned(),
            })
        };
        let rule = configured.get(&tag.name);
        let standard = standard(&tag.name);
        if rule.is_some_and(|rule| !rule.supported) {
            emit("unsupported-tag", "is disabled by tsdoc.json");
            continue;
        }
        let syntax = rule.and_then(|rule| rule.syntax_kind).or(standard);
        let Some(syntax) = syntax else {
            emit("unknown-tag", "has no TSDoc definition");
            continue;
        };
        if tag.inline != (syntax == Syntax::Inline) || !tag.valid {
            emit("malformed-tag", "does not match its TSDoc syntax");
        }
        let count = found.entry(&tag.name).or_insert(0u32);
        *count += 1;
        if *count > 1 && rule.is_some_and(|rule| !rule.allow_multiple) {
            emit("duplicate-tag", "can appear only once");
        }
    }
}

fn standard(tag: &str) -> Option<Syntax> {
    match tag {
        "alpha"
        | "beta"
        | "internal"
        | "public"
        | "packageDocumentation"
        | "preapproved"
        | "eventProperty"
        | "virtual"
        | "override"
        | "sealed"
        | "readonly"
        | "experimental" => Some(Syntax::Modifier),
        "remarks" | "privateRemarks" | "param" | "typeParam" | "returns" | "deprecated"
        | "example" | "defaultValue" | "throws" | "see" => Some(Syntax::Block),
        "link" | "linkcode" | "linkplain" | "inheritDoc" | "inheritdoc" | "label" => {
            Some(Syntax::Inline)
        }
        _ => None,
    }
}
