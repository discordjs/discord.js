use std::{collections::BTreeSet, fmt::Write};

use anyhow::{Result, ensure};
use serde::Deserialize;

use super::{CompilerOutput, Names, is_identifier};

#[derive(Deserialize)]
pub(crate) struct NamespaceMember {
    pub(crate) name: String,
    pub(crate) local: usize,
    pub(crate) is_type: bool,
    pub(crate) is_value: bool,
    pub(crate) is_namespace: bool,
    pub(crate) generic_names: Vec<String>,
}

pub(super) fn render(
    destination: &mut String,
    output: &CompilerOutput,
    names: &Names,
    local: usize,
    members: &[&NamespaceMember],
) -> Result<()> {
    let declaration = names.local(output, local)?;
    writeln!(destination, "declare namespace {declaration} {{")?;
    let mut rendered = BTreeSet::new();
    for member in members {
        let name = &member.name;
        let binding = names.local(output, member.local)?;
        ensure!(
            is_identifier(name) && name != "default",
            "namespace export {name} needs a named declaration"
        );
        if !rendered.insert((name, binding)) {
            continue;
        }
        if member.is_namespace {
            writeln!(destination, "  export import {name} = {binding};")?;
            continue;
        }
        if member.is_type {
            let declaration =
                type_parameters(&output.nodes[member.local].signature.type_parameters);
            let arguments = type_parameters(&member.generic_names);
            writeln!(
                destination,
                "  export type {name}{declaration} = {binding}{arguments};"
            )?;
        }
        if member.is_value {
            writeln!(destination, "  export const {name}: typeof {binding};")?;
        }
    }
    writeln!(destination, "}}\n")?;
    Ok(())
}

fn type_parameters(names: &[String]) -> String {
    if names.is_empty() {
        String::new()
    } else {
        format!("<{}>", names.join(", "))
    }
}
