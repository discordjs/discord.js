pub(crate) mod edits;
mod names;
mod namespace;
mod selection;

pub(super) use namespace::NamespaceMember;

use std::{collections::BTreeSet, fmt::Write};

use anyhow::{Result, ensure};
use grain_model::{Release, Severity};
use serde::Deserialize;

use crate::convert::CompilerOutput;

pub(super) use edits::External;
use edits::{Edit, Span, render_declaration};
use names::{Names, binding_name, is_identifier};
use selection::Selection;

#[derive(Deserialize)]
pub(super) struct Template {
    pub(super) unit: usize,
    pub(crate) name: Option<String>,
    pub(crate) source: String,
    pub(crate) prefix: String,
    pub(crate) suffix: String,
    pub(crate) edits: Vec<Edit>,
    pub(crate) children: Vec<Child>,
}

#[derive(Deserialize)]
pub(crate) struct Child {
    #[serde(flatten)]
    pub(crate) span: Span,
    pub(crate) local: usize,
}

pub(super) fn render(
    output: &CompilerOutput,
    minimum: Release,
    omit_trimming_comments: bool,
) -> Result<String> {
    let errors: Vec<_> = output
        .diagnostics
        .iter()
        .filter(|diagnostic| diagnostic.severity == Severity::Error)
        .map(|diagnostic| diagnostic.message.as_str())
        .collect();
    ensure!(
        errors.is_empty(),
        "TypeScript declaration errors:\n{}",
        errors.join("\n")
    );
    let Selection {
        chosen,
        public,
        reexports,
        namespaces,
        externals,
        removals,
        omitted,
    } = Selection::collect(output, minimum)?;
    let names = Names::assign(output, &public, &chosen, externals, &namespaces);
    let mut document = String::new();
    for (external, name) in &names.externals {
        let specifier = serde_json::to_string(&external.specifier)?;
        match external.member.as_str() {
            "*" => writeln!(document, "import * as {name} from {specifier};")?,
            "default" => writeln!(document, "import {name} from {specifier};")?,
            member => writeln!(
                document,
                "import {{ {member} as {name} }} from {specifier};"
            )?,
        }
    }
    if !names.externals.is_empty() {
        document.push('\n');
    }
    for index in chosen {
        let item = &output.nodes[index];
        let template = item
            .template
            .as_ref()
            .expect("templates checked during traversal");
        if !item.markdown.is_empty() {
            document.push_str("/**\n");
            for line in item.markdown.lines() {
                writeln!(document, " * {line}")?;
            }
            document.push_str(" */\n");
        }
        let declaration = render_declaration(
            template,
            &removals[&index],
            &names,
            output,
            omit_trimming_comments,
        )?;
        writeln!(document, "{declaration}\n")?;
    }
    if !omit_trimming_comments {
        let exposed: BTreeSet<_> = public.iter().map(|(_, name, _)| name.as_str()).collect();
        for name in &omitted {
            if !exposed.contains(name.as_str()) {
                writeln!(document, "{}", trimming_comment(name))?;
            }
        }
    }
    for (local, members) in namespaces {
        namespace::render(&mut document, output, &names, local, &members)?;
    }
    let mut export_names = BTreeSet::new();
    let mut type_exports = BTreeSet::new();
    let mut assignment = None;
    for (local, public_name, type_only) in public {
        let name = names.local(output, local)?;
        if public_name == "export=" {
            assignment = Some(name);
            continue;
        }
        let public_name = binding_name(&public_name)?;
        let binding = if public_name == name {
            name.to_owned()
        } else {
            format!("{name} as {public_name}")
        };
        if type_only {
            type_exports.insert(binding);
        } else {
            export_names.insert(binding);
        }
    }
    for (external, public, type_only) in reexports {
        let specifier = serde_json::to_string(&external.specifier)?;
        let public = binding_name(&public)?;
        let keyword = if type_only { "export type" } else { "export" };
        if external.member == "*" {
            writeln!(document, "{keyword} * as {public} from {specifier};")?;
        } else {
            let member = binding_name(&external.member)?;
            writeln!(
                document,
                "{keyword} {{ {member} as {public} }} from {specifier};"
            )?;
        }
    }
    for (keyword, exports) in [("export", export_names), ("export type", type_exports)] {
        if !exports.is_empty() {
            let bindings = exports.into_iter().collect::<Vec<_>>().join(", ");
            writeln!(document, "{keyword} {{ {bindings} }};")?;
        }
    }
    if let Some(name) = assignment {
        writeln!(document, "export = {name};")?;
    } else {
        document.push_str("export {};\n");
    }
    Ok(document)
}

fn trimming_comment(name: &str) -> String {
    format!(
        "/* Excluded from this release type: {} */",
        name.replace("*/", "* /")
    )
}
