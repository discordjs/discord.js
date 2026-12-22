use std::collections::{BTreeMap, BTreeSet};

use anyhow::{Context, Result};

use super::{CompilerOutput, External, NamespaceMember};

pub(super) struct Names {
    locals: BTreeMap<usize, String>,
    pub(super) externals: BTreeMap<External, String>,
}

impl Names {
    pub(super) fn assign(
        output: &CompilerOutput,
        public: &BTreeSet<(usize, String, bool)>,
        units: &BTreeSet<usize>,
        externals: BTreeSet<External>,
        namespaces: &BTreeMap<usize, Vec<&NamespaceMember>>,
    ) -> Self {
        let mut taken: BTreeSet<_> = namespaces
            .values()
            .flatten()
            .map(|member| member.name.clone())
            .collect();
        let mut names = Self {
            locals: BTreeMap::new(),
            externals: BTreeMap::new(),
        };
        // Give publicly exposed bindings first choice of their original name.
        for index in public.iter().map(|(index, _, _)| index).chain(units.iter()) {
            let node = &output.nodes[*index];
            let (key, suggested) =
                node.template
                    .as_ref()
                    .map_or((*index, node.name.as_str()), |template| {
                        (
                            template.unit,
                            template.name.as_deref().unwrap_or("_default"),
                        )
                    });
            names
                .locals
                .entry(key)
                .or_insert_with(|| allocate(&mut taken, suggested));
        }
        for external in externals {
            let member = &external.member;
            let proposal = if is_identifier(member) && member != "default" {
                member
            } else {
                "_external"
            };
            let name = allocate(&mut taken, proposal);
            names.externals.insert(external, name);
        }
        names
    }

    pub(super) fn local(&self, output: &CompilerOutput, index: usize) -> Result<&str> {
        let unit = output.nodes[index]
            .template
            .as_ref()
            .map_or(index, |template| template.unit);
        self.locals
            .get(&unit)
            .map(String::as_str)
            .context("unbound declaration in rollup")
    }
}

pub(super) fn binding_name(name: &str) -> Result<String> {
    if is_identifier(name) {
        Ok(name.to_owned())
    } else {
        Ok(serde_json::to_string(name)?)
    }
}

pub(super) fn is_identifier(name: &str) -> bool {
    name.starts_with(|character: char| character.is_alphabetic() || matches!(character, '_' | '$'))
        && name
            .chars()
            .all(|character| character.is_alphanumeric() || matches!(character, '_' | '$'))
}

fn allocate(taken: &mut BTreeSet<String>, proposal: &str) -> String {
    if taken.insert(proposal.to_owned()) {
        return proposal.to_owned();
    }
    for candidate in (2..).map(|index| format!("{proposal}_{index}")) {
        if taken.insert(candidate.clone()) {
            return candidate;
        }
    }
    unreachable!()
}
