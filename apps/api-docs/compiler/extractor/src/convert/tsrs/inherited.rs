use super::*;
use declarations::visibility;
use std::collections::HashSet;
use tsrs_checker::{ObjectFlags, SignatureKind, Type, TypeFlags, TypeFormatFlags};

impl CompilerType {
    pub(super) fn append(&mut self, other: &Self) {
        let offset = self.text.len();
        self.text.push_str(&other.text);
        self.references
            .extend(other.references.iter().cloned().map(|mut link| {
                link.span = link.span.map(|span| span.map(|v| v + offset));
                link
            }));
    }
}

impl Reader<'_> {
    fn type_links(
        &mut self,
        t: P<Type>,
        seen: &mut HashSet<P<Type>>,
        links: &mut Vec<(String, Vec<CompilerReference>)>,
    ) {
        if !seen.insert(t) {
            return;
        }
        let alias = t.alias();
        if let Some(sym) = alias.and_then(|a| a.symbol()).or_else(|| t.symbol()) {
            for (_, r) in self.symbol_references(sym) {
                let spelling = ast::escape_internal_symbol_name(sym.name());
                let i = links
                    .iter()
                    .position(|(key, _)| key == &spelling)
                    .unwrap_or_else(|| {
                        links.push((spelling, vec![]));
                        links.len() - 1
                    });
                let list = &mut links[i].1;
                if !list.contains(&r) {
                    list.push(r)
                }
            }
        }
        if let Some(alias) = alias {
            for &arg in alias.type_arguments() {
                self.type_links(arg, seen, links);
            }
            return;
        }
        if t.object_flags().intersects(ObjectFlags::Reference) {
            for &arg in self.checker.get_type_arguments_exported(t) {
                self.type_links(arg, seen, links)
            }
        }
        if t.flags().intersects(TypeFlags::UnionOrIntersection) {
            for &arg in t.types() {
                self.type_links(arg, seen, links)
            }
        }
        if t.flags().intersects(TypeFlags::IndexedAccess) {
            let access = t.as_indexed_access_type();
            for arg in [access.object_type(), access.index_type()]
                .into_iter()
                .flatten()
            {
                self.type_links(arg, seen, links)
            }
        }
    }

    fn render(&mut self, t: P<Type>, scope: Decl) -> String {
        self.checker.type_to_string_ex(
            t,
            Some(scope),
            TypeFormatFlags::NoTruncation | TypeFormatFlags::UseAliasDefinedOutsideCurrentScope,
            None,
        )
    }
    pub(super) fn semantic(&mut self, t: P<Type>, scope: Decl) -> CompilerType {
        if let Some(value) = self.rendered.get(&(scope, t)) {
            return value.clone();
        }
        let text = self.render(t, scope);
        let mut links = Vec::new();
        self.type_links(t, &mut HashSet::new(), &mut links);
        let mut references = vec![];
        let mut placed = HashSet::new();
        let mut scanner = scanner::Scanner::new();
        scanner.set_skip_trivia(true);
        scanner.set_text(tsrs_core::alloc_str(&text));
        loop {
            let kind = scanner.scan();
            if kind == K::EndOfFile {
                break;
            }
            let word = scanner.token_text();
            let start = scanner.token_start() as usize;
            let end = start + word.len();
            let before = text[..start].trim_end();
            let after = text[end..]
                .trim_start()
                .trim_start_matches('?')
                .trim_start();
            if after.starts_with(':') && !before.ends_with(['.', '?']) {
                continue;
            }
            let reference = if let Some(builtin) = signatures::builtin(word) {
                if before.ends_with('.') || after.starts_with('(') {
                    continue;
                }
                builtin
            } else if kind == K::Identifier
                && let Some([link]) = links
                    .iter()
                    .find(|(k, _)| k == word)
                    .map(|(_, v)| v.as_slice())
            {
                placed.insert(word);
                link.clone()
            } else {
                continue;
            };
            references.push(CompilerTypeReference {
                spelling: word.into(),
                span: Some([start, end]),
                reference,
            });
        }
        for (spelling, refs) in links {
            if !placed.contains(spelling.as_str()) {
                for reference in refs {
                    references.push(CompilerTypeReference {
                        spelling: spelling.clone(),
                        span: None,
                        reference,
                    })
                }
            }
        }
        let value = CompilerType { text, references };
        self.rendered.insert((scope, t), value.clone());
        value
    }
    pub(super) fn inherit(&mut self, index: usize, n: Decl) {
        if !matches!(n.kind(), K::ClassDeclaration | K::InterfaceDeclaration)
            || ast::get_extends_heritage_clause_elements(n).is_empty()
        {
            return;
        }
        let owner = n
            .name()
            .and_then(|d| self.checker.get_symbol_at_location_exported(d));
        let ty = self.checker.get_type_at_location(n);
        let mut members = vec![];
        for &member in self.checker.get_properties_of_type_exported(ty) {
            let decls = member.declarations();
            if decls.iter().any(|d| {
                d.parent() == Some(n)
                    || owner.is_some()
                        && d.parent()
                            .and_then(|p| p.name())
                            .and_then(|name| self.checker.get_symbol_at_location_exported(name))
                            == owner
            }) {
                continue;
            }
            let visible: Vec<_> = decls
                .iter()
                .copied()
                .filter(|&d| visibility(d) != Visibility::Private)
                .collect();
            let Some(&first) = visible.first() else {
                continue;
            };
            let Some(ty) = self.checker.get_type_of_symbol_at_location(member, Some(n)) else {
                continue;
            };
            let computed = first
                .name()
                .filter(|_| member.name().starts_with('\u{7f}'))
                .map(scanner::get_text_of_node);
            let name = computed.as_deref().unwrap_or(member.name());
            if visible
                .iter()
                .any(|d| matches!(d.kind(), K::MethodDeclaration | K::MethodSignature))
            {
                let calls = self
                    .checker
                    .get_signatures_of_type_exported(ty, SignatureKind::Call);
                if !calls.is_empty() {
                    for &call in calls {
                        let Some(d) = call.declaration().filter(|d| visible.contains(d)) else {
                            continue;
                        };
                        if let Some(target) = self.reference(d, member) {
                            members.push(CompilerInheritedMember::Method(Box::new(
                                self.method(n, name, call, target),
                            )));
                        }
                    }
                    continue;
                }
            }
            let source = visible
                .into_iter()
                .find(|d| d.kind() == K::GetAccessor)
                .unwrap_or(first);
            let Some(target) = self.reference(source, member) else {
                continue;
            };
            let declared = self.semantic(ty, n);
            let sep = if member.flags.get().intersects(SymbolFlags::Optional) {
                "?: "
            } else {
                ": "
            };
            let types = &mut self.nodes[index].inherited_property_types;
            members.push(CompilerInheritedMember::Property(
                target,
                format!("{name}{sep}"),
                types.len(),
            ));
            types.push(declared);
        }
        self.nodes[index].inherited_members = members;
    }

    fn method(
        &mut self,
        scope: Decl,
        name: &str,
        call: P<tsrs_checker::Signature>,
        target: CompilerReference,
    ) -> CompilerMethod {
        let mut excerpt = CompilerType {
            text: name.into(),
            ..Default::default()
        };
        let mut signature = Signature::default();
        let mut types = CompilerSignatureTypes::default();
        for &param in call.type_parameters() {
            excerpt
                .text
                .push_str(if types.generics.is_empty() { "<" } else { ", " });
            let start = excerpt.text.len();
            let name = self.render(param, scope);
            excerpt.text.push_str(&name);
            let mut bounds = vec![];
            if let Some(bound) = self
                .checker
                .get_constraint_of_type_parameter_exported(param)
            {
                let value = self.semantic(bound, scope);
                excerpt.text.push_str(" extends ");
                excerpt.append(&value);
                bounds.push(value);
            }
            let default = self
                .checker
                .get_default_from_type_parameter_exported(param)
                .map(|t| self.semantic(t, scope));
            if let Some(value) = &default {
                excerpt.text.push_str(" = ");
                excerpt.append(value);
            }
            let declaration = excerpt.text[start..].to_owned();
            signature.type_parameters.push(declaration.clone());
            types.generics.push(CompilerGeneric {
                name,
                declaration,
                binding: None,
                bounds,
                default,
            });
        }
        if !types.generics.is_empty() {
            excerpt.text.push('>');
        }
        excerpt.text.push('(');
        for (i, &param) in call.parameters().iter().enumerate() {
            let Some(ty) = self
                .checker
                .get_type_of_symbol_at_location(param, Some(scope))
            else {
                continue;
            };
            let value = self.semantic(ty, scope);
            let decl = param
                .value_declaration()
                .or_else(|| call.declaration()?.parameters().get(i).copied());
            let name = decl
                .and_then(|d| d.name())
                .map(scanner::get_text_of_node)
                .unwrap_or_else(|| param.name().into());
            let optional = param.flags.get().intersects(SymbolFlags::Optional)
                || decl.is_some_and(|d| {
                    d.question_token().is_some()
                        || d.kind() == K::Parameter && d.initializer().is_some()
                });
            let variadic = decl.is_some_and(|d| {
                d.kind() == K::Parameter
                    && d.as_parameter_declaration().dot_dot_dot_token().is_some()
            });
            if i != 0 {
                excerpt.text.push_str(", ")
            }
            if variadic {
                excerpt.text.push_str("...")
            }
            excerpt.text.push_str(&name);
            excerpt.text.push_str(if optional { "?: " } else { ": " });
            excerpt.append(&value);
            signature.parameters.push(Parameter {
                name,
                type_text: value.text.clone(),
                optional,
                variadic,
                default: None,
                r#type: None,
            });
            types.parameters.push(Some(value));
        }
        excerpt.text.push_str("): ");
        let ty = self.checker.get_return_type_of_signature_exported(call);
        let result = self.semantic(ty, scope);
        excerpt.append(&result);
        signature.result = Some(result.text.clone());
        signature.text = excerpt.text.clone();
        types.excerpt = Some(excerpt);
        types.result = Some(result);
        CompilerMethod {
            target,
            signature,
            signature_types: types,
        }
    }
}
