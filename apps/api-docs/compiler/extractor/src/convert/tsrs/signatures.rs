use super::*;
use declarations::kind;
use scanner::get_text_of_node as text;

pub(super) fn builtin(name: &str) -> Option<CompilerReference> {
    matches!(
        name,
        "any"
            | "boolean"
            | "intrinsic"
            | "never"
            | "null"
            | "number"
            | "object"
            | "string"
            | "symbol"
            | "undefined"
            | "unknown"
            | "void"
    )
    .then(|| {
        CompilerReference::External(Box::new(Reference {
            kind: Some("builtin".into()),
            path: vec![name.into()],
            absolute: true,
            ..Default::default()
        }))
    })
}

fn parameter(n: Decl) -> Parameter {
    Parameter {
        name: n.name().map(text).unwrap_or_default(),
        type_text: n.type_node().map(text).unwrap_or_else(|| "any".into()),
        optional: n.question_token().is_some() || n.initializer().is_some(),
        variadic: n.kind() == K::Parameter
            && n.as_parameter_declaration().dot_dot_dot_token().is_some(),
        default: n.initializer().map(|v| grain_model::DefaultValue {
            text: text(v),
            origin: "source".into(),
        }),
        r#type: None,
    }
}
fn end(n: Decl) -> usize {
    n.end().expect_source("parsed declaration") as usize
}
fn named(n: Decl) -> bool {
    matches!(
        n.kind(),
        K::Identifier | K::QualifiedName | K::PropertyAccessExpression
    ) && n.parent().and_then(|p| p.name()) != Some(n)
}

impl Reader<'_> {
    fn resolve_name(&mut self, n: Decl) -> Vec<(Decl, CompilerReference)> {
        let key = match n.kind() {
            K::QualifiedName => n.as_qualified_name().right(),
            K::PropertyAccessExpression => n.name().unwrap_or(n),
            _ => n,
        };
        let Some(binding) = self.checker.get_symbol_at_location_exported(key) else {
            return vec![];
        };
        let sym = self.resolve(binding);
        let decls = sym.declarations();
        if decls.len() > 1 && decls.iter().all(|d| d.kind() == K::TypeParameter) {
            let mut scope = key.parent();
            while let Some(owner) = scope {
                if let Some(&d) = decls.iter().find(|d| d.parent() == scope) {
                    return self.reference(d, sym).map(|r| (d, r)).into_iter().collect();
                }
                scope = owner.parent();
            }
        }
        let mut references = self.symbol_references(sym);
        if binding.flags.get().intersects(SymbolFlags::Alias)
            && let Some(alias) = binding
                .declarations()
                .iter()
                .find(|d| matches!(d.kind(), K::ImportSpecifier | K::ImportClause))
        {
            let (exposed, statement) = if alias.kind() == K::ImportClause {
                ("default".to_owned(), alias.parent())
            } else {
                let import = alias.as_import_specifier();
                (
                    text(import.property_name().unwrap_or_else(|| import.name())),
                    alias
                        .parent()
                        .and_then(|p| p.parent())
                        .and_then(|p| p.parent()),
                )
            };
            for (decl, reference) in &mut references {
                if let CompilerReference::External(r) = reference {
                    // A namespace re-export resolves to the module itself.
                    if decl.kind() != K::SourceFile {
                        r.path = vec![exposed.clone()];
                    }
                    if let Some(stmt) = statement
                        && stmt.kind() == K::ImportDeclaration
                    {
                        declarations::set_subpath(r, stmt.as_import_declaration().module_specifier);
                    }
                }
            }
        }
        references
    }
    pub(super) fn symbol_references(&mut self, sym: Sym) -> Vec<(Decl, CompilerReference)> {
        let mut seen = vec![];
        let mut refs = vec![];
        for &decl in sym.declarations() {
            if matches!(
                decl.kind(),
                K::EnumDeclaration | K::ModuleDeclaration | K::InterfaceDeclaration
            ) {
                if seen.contains(&decl.kind()) {
                    self.collect(decl, None);
                    continue;
                }
                seen.push(decl.kind());
            }
            if let Some(reference) = self.reference(decl, sym) {
                refs.push((decl, reference));
            }
        }
        refs
    }
    fn references(&mut self, owner: Decl, n: Decl, refs: &mut Vec<CompilerReference>) {
        if n != owner && kind(n).is_some() {
            return;
        }
        if named(n) {
            for (decl, r) in self.resolve_name(n) {
                if decl != owner && !refs.contains(&r) {
                    refs.push(r);
                }
            }
        }
        n.for_each_child(&mut |child| {
            self.references(owner, child, refs);
            false
        });
    }
    fn links(
        &mut self,
        n: Decl,
        file: File,
        start: usize,
        limit: usize,
        prefix: usize,
        links: &mut Vec<CompilerTypeReference>,
    ) {
        if end(n) <= limit && n.parent().and_then(|p| p.name()) != Some(n) {
            let found = if named(n) {
                self.resolve_name(n)
                    .into_iter()
                    .map(|(_, r)| r)
                    .collect::<Vec<_>>()
            } else if matches!(
                n.kind(),
                K::AnyKeyword
                    | K::BigIntKeyword
                    | K::BooleanKeyword
                    | K::IntrinsicKeyword
                    | K::NeverKeyword
                    | K::NumberKeyword
                    | K::ObjectKeyword
                    | K::StringKeyword
                    | K::SymbolKeyword
                    | K::UndefinedKeyword
                    | K::UnknownKeyword
                    | K::VoidKeyword
            ) || n.kind() == K::NullKeyword
                && n.parent().is_some_and(|p| p.kind() == K::LiteralType)
            {
                builtin(&text(n)).into_iter().collect()
            } else {
                vec![]
            };
            if !found.is_empty() {
                let pos = scanner::get_token_pos_of_node(n, file, false) as usize;
                if pos >= start {
                    let span = Some([pos - start + prefix, end(n) - start + prefix]);
                    for reference in found {
                        if !links
                            .iter()
                            .rev()
                            .take_while(|l| l.span == span)
                            .any(|l| l.reference == reference)
                        {
                            links.push(CompilerTypeReference {
                                spelling: text(n),
                                span,
                                reference,
                            });
                        }
                    }
                }
                return;
            }
        }
        n.for_each_child(&mut |child| {
            if child.pos().expect_source("parsed node") as usize >= limit {
                return true;
            }
            self.links(child, file, start, limit, prefix, links);
            false
        });
    }
    fn expression(&mut self, n: Decl, file: File, excerpt: Option<(&str, usize)>) -> CompilerType {
        let start = scanner::get_token_pos_of_node(n, file, false) as usize;
        let (value, prefix) = excerpt
            .map(|(s, p)| (s.to_string(), p))
            .unwrap_or_else(|| (text(n), 0));
        let mut references = vec![];
        self.links(
            n,
            file,
            start,
            start + value.len() - prefix,
            prefix,
            &mut references,
        );
        CompilerType {
            text: value,
            references,
        }
    }
    pub(super) fn signature(&mut self, index: usize, n: Decl, file: File, start: u32) {
        let mut references = vec![];
        self.references(n, n, &mut references);
        let mut prefix = 0;
        let value;
        if n.kind() == K::VariableDeclaration {
            let flags = n.parent().unwrap().flags.get();
            let keyword = if flags.intersects(ast::NodeFlags::Const) {
                "const"
            } else if flags.intersects(ast::NodeFlags::Let) {
                "let"
            } else {
                "var"
            };
            prefix = keyword.len() + 1;
            value = format!("{keyword} {};", text(n));
        } else if declarations::has_members(n)
            && let Some(list) = n.member_list()
        {
            let limit = list.pos().expect_source("member list") as usize;
            value = file
                .text()
                .get(start as usize..limit)
                .and_then(|s| s.rsplit_once('{'))
                .map(|(head, _)| head.trim_end().to_owned())
                .unwrap_or_else(|| text(n));
        } else if n.kind() == K::ModuleDeclaration
            && let Some(body) = n.body()
        {
            value = file.text()
                [start as usize..scanner::get_token_pos_of_node(body, file, false) as usize]
                .trim_end()
                .into();
        } else {
            value = text(n);
        }
        let parameters = if n.function_like_data().is_some() {
            n.parameters()
        } else {
            &[]
        };
        let excerpt = self.expression(n, file, Some((&value, prefix)));
        // Type annotations are slices of the declaration. Rebase their resolved
        // links instead of walking the same syntax and querying the checker again.
        let mut annotation = |t: Decl| {
            let begin = scanner::get_token_pos_of_node(t, file, false) as usize;
            let offset = begin - start as usize + prefix;
            let limit = end(t) - start as usize + prefix;
            let Some(slice) = excerpt.text.get(offset..limit) else {
                return self.expression(t, file, None);
            };
            let first = excerpt
                .references
                .partition_point(|r| r.span.is_some_and(|[a, _]| a < offset));
            let references = excerpt.references[first..]
                .iter()
                .take_while(|r| r.span.is_some_and(|[a, _]| a < limit))
                .filter_map(|r| {
                    let [a, b] = r.span?;
                    if a < offset || b > limit {
                        return None;
                    }
                    let mut link = r.clone();
                    link.span = Some([a - offset, b - offset]);
                    Some(link)
                })
                .collect();
            CompilerType {
                text: slice.into(),
                references,
            }
        };
        let mut types = CompilerSignatureTypes::default();
        let declared = n
            .type_node()
            .or_else(|| {
                (n.kind() == K::TypeParameter)
                    .then(|| n.as_type_parameter_declaration().constraint)
                    .flatten()
            })
            .map(&mut annotation);
        if ast::is_function_like_declaration(n) || n.kind() == K::IndexSignature {
            types.result = declared
        } else {
            types.declared = declared
        }
        for &param in parameters {
            types
                .parameters
                .push(param.type_node().map(&mut annotation));
        }
        for &param in declarations::generics(n) {
            let p = param.as_type_parameter_declaration();
            types.generics.push(CompilerGeneric {
                name: text(p.name),
                declaration: text(param),
                binding: None,
                bounds: p.constraint.map(&mut annotation).into_iter().collect(),
                default: p.default_type.map(&mut annotation),
            });
        }
        if matches!(n.kind(), K::ClassDeclaration | K::InterfaceDeclaration) {
            for (kind, items) in [
                ("extends", ast::get_extends_heritage_clause_elements(n)),
                (
                    "implements",
                    ast::get_implements_heritage_clause_elements(n),
                ),
            ] {
                for &t in items {
                    types.heritage.push(CompilerHeritage {
                        kind: kind.into(),
                        r#type: annotation(t),
                    });
                }
            }
        }
        for (generic, param) in types.generics.iter_mut().zip(declarations::generics(n)) {
            generic.binding = self.ids.get(param).copied();
        }
        types.excerpt = Some(excerpt);
        let record = &mut self.nodes[index];
        record.references = references;
        record.signature_types = types;
        record.signature = Signature {
            text: value,
            parameters: parameters.iter().copied().map(parameter).collect(),
            type_parameters: declarations::generics(n)
                .iter()
                .copied()
                .map(text)
                .collect(),
            result: n
                .type_node()
                .or_else(|| match n.kind() {
                    K::EnumMember
                    | K::PropertyDeclaration
                    | K::PropertySignature
                    | K::VariableDeclaration => n.initializer(),
                    _ => None,
                })
                .map(text),
            ..Default::default()
        };
    }
}
