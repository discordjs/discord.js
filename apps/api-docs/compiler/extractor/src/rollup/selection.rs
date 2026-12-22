use std::collections::{BTreeMap, BTreeSet};

use anyhow::{Context, Result};
use grain_model::{Release, Visibility};

use crate::{
    convert::{CompilerOutput, CompilerReference},
    release::ReleasePlan,
};

use super::{External, NamespaceMember, Span};

pub(super) struct Selection<'a> {
    pub(super) chosen: BTreeSet<usize>,
    pub(super) public: BTreeSet<(usize, String, bool)>,
    pub(super) reexports: BTreeSet<(External, String, bool)>,
    pub(super) namespaces: BTreeMap<usize, Vec<&'a NamespaceMember>>,
    pub(super) externals: BTreeSet<External>,
    pub(super) removals: BTreeMap<usize, BTreeMap<Span, usize>>,
    pub(super) omitted: BTreeSet<String>,
}

impl<'a> Selection<'a> {
    pub(super) fn collect(output: &'a CompilerOutput, minimum: Release) -> Result<Self> {
        let releases = ReleasePlan::from(output).effective;

        let mut chosen = BTreeSet::new();
        let mut public = BTreeSet::new();
        let mut reexports = BTreeSet::new();
        let mut namespaces = BTreeMap::new();
        let mut omitted = BTreeSet::new();
        for export in &output.exports {
            if export.path.len() != 1 {
                continue;
            }
            match &export.reference {
                CompilerReference::Local { local } if releases[*local] >= minimum => {
                    if let Some(members) = &export.namespace {
                        let members: Vec<_> = members
                            .iter()
                            .filter(|member| releases[member.local] >= minimum)
                            .collect();
                        chosen.extend(members.iter().map(|member| member.local));
                        namespaces.insert(*local, members);
                    } else {
                        chosen.insert(*local);
                    }
                    public.insert((*local, export.path[0].clone(), export.type_only));
                }
                CompilerReference::Local { .. } => {
                    omitted.insert(export.path[0].clone());
                }
                CompilerReference::External(_) if export.binding.is_some() => {
                    let Some(binding) = &export.binding else {
                        unreachable!()
                    };
                    reexports.insert((binding.clone(), export.path[0].clone(), export.type_only));
                }
                CompilerReference::External(_) => {
                    anyhow::bail!(
                        "external re-export {} needs a declaration import",
                        export.path[0]
                    );
                }
            }
        }

        let mut by_unit = BTreeMap::<usize, Vec<usize>>::new();
        for (index, node) in output.nodes.iter().enumerate() {
            if let Some(template) = &node.template
                && releases[index] >= minimum
            {
                by_unit.entry(template.unit).or_default().push(index);
            }
        }
        let mut pending: Vec<_> = chosen.iter().copied().collect();
        let mut externals = BTreeSet::new();
        let mut removals = BTreeMap::new();
        while let Some(index) = pending.pop() {
            let item = &output.nodes[index];
            let template = item
                .template
                .as_ref()
                .with_context(|| format!("cannot flatten {}", item.name))?;
            let mut removed: BTreeMap<_, _> = template
                .children
                .iter()
                .filter(|member| {
                    releases[member.local] < minimum
                        && output.nodes[member.local].visibility != Visibility::Private
                })
                .map(|child| (child.span, child.local))
                .collect();
            // A containing declaration absorbs the edits of any excluded descendants.
            removed = removed
                .iter()
                .filter(|(span, _)| {
                    !removed
                        .keys()
                        .any(|outer| outer != *span && outer.contains(**span))
                })
                .map(|(span, local)| (*span, *local))
                .collect();
            for edit in &template.edits {
                if removed.keys().any(|span| span.contains(edit.span)) {
                    continue;
                }
                if let Some(external) = &edit.external {
                    externals.insert(external.clone());
                }
                if let Some(local) = edit.local {
                    let target = output.nodes[local]
                        .template
                        .as_ref()
                        .context("rollup reference is not a top-level declaration")?;
                    if target.unit == template.unit {
                        continue;
                    }
                    let group = by_unit.get(&target.unit).with_context(|| {
                        format!(
                            "retained {} references trimmed {}",
                            item.name, output.nodes[local].name
                        )
                    })?;
                    for &candidate in group {
                        if chosen.insert(candidate) {
                            pending.push(candidate);
                        }
                    }
                }
            }
            removals.insert(index, removed);
        }
        Ok(Self {
            chosen,
            public,
            reexports,
            namespaces,
            externals,
            removals,
            omitted,
        })
    }
}
