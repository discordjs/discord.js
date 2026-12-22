//! Build the same byte-relative edit plan used by the bridge. Run only after
//! all references have been collected so forward references have local IDs.
use super::*;
use crate::rollup::{
    Child, External, Template,
    edits::{Edit, Span},
};
use scanner::get_text_of_node as text;

fn top_level(node: Decl) -> bool {
    let mut parent = node.parent();
    if node.kind() == K::VariableDeclaration {
        parent = parent
            .and_then(|list| list.parent())
            .and_then(|statement| statement.parent());
    }
    parent.is_some_and(|p| p.kind() == K::SourceFile)
}

pub(super) fn external(specifier: Decl, member: String) -> External {
    External {
        specifier: text(specifier).trim_matches(['\'', '"']).into(),
        member,
    }
}

fn imported(symbol: Sym) -> Option<External> {
    let &alias = symbol.declarations().first()?;
    let (statement, member) = match alias.kind() {
        K::ImportSpecifier => {
            let import = alias.as_import_specifier();
            (
                alias.parent()?.parent()?.parent()?,
                text(import.property_name().unwrap_or_else(|| import.name())),
            )
        }
        K::ImportClause => (alias.parent()?, "default".into()),
        K::NamespaceImport => (alias.parent()?.parent()?, "*".into()),
        _ => return None,
    };
    if statement.kind() != K::ImportDeclaration {
        return None;
    }
    let binding = external(statement.as_import_declaration().module_specifier, member);
    (!binding.specifier.starts_with('.')).then_some(binding)
}

impl Reader<'_> {
    pub(super) fn templates(&mut self) {
        let roots: Vec<_> = self
            .ids
            .iter()
            .filter(|(node, _)| top_level(**node))
            .map(|(&n, &i)| (n, i))
            .collect();
        for (node, index) in roots {
            let file = ast::get_source_file_of_node(node).expect("collected source");
            let start = scanner::get_token_pos_of_node(node, file, false);
            let variable = node.kind() == K::VariableDeclaration;
            let prefix = match node.kind() {
                K::VariableDeclaration => {
                    let flags = node.parent().unwrap().flags.get();
                    if flags.intersects(ast::NodeFlags::Const) {
                        "declare const "
                    } else if flags.intersects(ast::NodeFlags::Let) {
                        "declare let "
                    } else {
                        "declare var "
                    }
                }
                K::ClassDeclaration
                | K::FunctionDeclaration
                | K::EnumDeclaration
                | K::ModuleDeclaration => "declare ",
                _ => "",
            };
            let identifier = node.name().filter(|id| id.kind() == K::Identifier);
            let mut plan = Template {
                unit: self.nodes[index].binding.unwrap_or(index),
                source: text(node),
                name: identifier.map(text),
                prefix: prefix.into(),
                suffix: if variable { ";".into() } else { String::new() },
                edits: vec![],
                children: vec![],
            };
            let mut after_modifiers = start;
            node.for_each_child(&mut |child| {
                let span = span(file, start, child);
                if Some(child) == identifier {
                    plan.edits.push(Edit {
                        span,
                        local: Some(index),
                        external: None,
                        leading_space: false,
                    });
                } else if matches!(
                    child.kind(),
                    K::ExportKeyword | K::DefaultKeyword | K::DeclareKeyword | K::AbstractKeyword
                ) {
                    after_modifiers = child.end().expect_source("modifier");
                    if child.kind() != K::AbstractKeyword {
                        plan.edits.push(Edit {
                            span,
                            local: None,
                            external: None,
                            leading_space: false,
                        });
                    }
                } else {
                    self.visit_edit(child, file, start, &mut plan);
                }
                false
            });
            if identifier.is_none()
                && matches!(node.kind(), K::ClassDeclaration | K::FunctionDeclaration)
            {
                let keyword = if node.kind() == K::ClassDeclaration {
                    "class"
                } else {
                    "function"
                };
                let offset = (scanner::skip_trivia(file.text(), after_modifiers) - start) as usize;
                if plan
                    .source
                    .get(offset..)
                    .is_some_and(|suffix| suffix.starts_with(keyword))
                {
                    let at = offset + keyword.len();
                    plan.edits.push(Edit {
                        span: Span { start: at, end: at },
                        local: Some(index),
                        external: None,
                        leading_space: true,
                    });
                }
            }
            self.nodes[index].template = Some(plan);
        }
    }

    fn visit_edit(&mut self, child: Decl, file: File, start: u32, plan: &mut Template) {
        if let Some(&local) = self.ids.get(&child) {
            let mut range = span(file, start, child);
            range.start = child.pos().expect_source("member").saturating_sub(start) as usize;
            if child.kind() == K::EnumMember {
                let next =
                    scanner::skip_trivia(file.text(), child.end().expect_source("enum member"));
                if file.text().as_bytes().get(next as usize) == Some(&b',') {
                    range.end = (next - start + 1) as usize;
                }
            }
            plan.children.push(Child { span: range, local });
        }
        let key = match child.kind() {
            K::Identifier => Some(child),
            K::QualifiedName => Some(child.as_qualified_name().right()),
            K::PropertyAccessExpression => child.name(),
            _ => None,
        };
        if let Some(key) = key
            && let Some(binding) = self.checker.get_symbol_at_location_exported(key)
        {
            let symbol = self.resolve(binding);
            if !symbol
                .declarations()
                .iter()
                .any(|d| d.name() == Some(child))
            {
                let local = symbol
                    .declarations()
                    .iter()
                    .find(|d| top_level(**d))
                    .and_then(|d| self.ids.get(d))
                    .copied();
                let external =
                    if local.is_none() && binding.flags.get().intersects(SymbolFlags::Alias) {
                        imported(binding)
                    } else {
                        None
                    };
                if local.is_some() || external.is_some() {
                    plan.edits.push(Edit {
                        span: span(file, start, child),
                        local,
                        external,
                        leading_space: false,
                    });
                    return;
                }
            }
        }
        child.for_each_child(&mut |nested| {
            self.visit_edit(nested, file, start, plan);
            false
        });
    }
}

fn span(file: File, start: u32, node: Decl) -> Span {
    Span {
        start: (scanner::get_token_pos_of_node(node, file, false) - start) as usize,
        end: (node.end().expect_source("source span") - start) as usize,
    }
}
