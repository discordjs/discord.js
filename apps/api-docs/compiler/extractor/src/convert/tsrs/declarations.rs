use super::*;
use ast::ModifierFlags;
use scanner::get_text_of_node as text;

pub(super) fn set_subpath(reference: &mut Reference, specifier: Decl) -> bool {
    let Some(package) = &reference.package else {
        return false;
    };
    let value = text(specifier);
    if let Some(path) = value
        .trim_matches(['\'', '"'])
        .strip_prefix(&package.name)
        .and_then(|s| s.strip_prefix('/'))
    {
        reference.entry_point = Some(EntryPoint {
            path: format!("./{path}"),
            conditions: Vec::new(),
        });
        return true;
    }
    value.trim_matches(['\'', '"']) == package.name
}

pub(super) fn kind(n: Decl) -> Option<&'static str> {
    Some(match n.kind() {
        K::NamespaceExport | K::ModuleDeclaration => "namespace",
        K::TypeParameter => "type-parameter",
        K::ClassDeclaration => "class",
        K::InterfaceDeclaration => "interface",
        K::EnumDeclaration => "enum",
        K::EnumMember => "enum-member",
        K::FunctionDeclaration => "function",
        K::MethodDeclaration | K::MethodSignature => "method",
        K::Constructor | K::ConstructSignature => "constructor",
        K::CallSignature => "call-signature",
        K::IndexSignature => "index-signature",
        K::GetAccessor => "getter",
        K::SetAccessor => "setter",
        K::VariableDeclaration => "variable",
        K::TypeAliasDeclaration => "type-alias",
        K::PropertyDeclaration | K::PropertySignature => "property",
        _ => return None,
    })
}

pub(super) fn visibility(n: Decl) -> Visibility {
    let flags = ast::get_combined_modifier_flags(n);
    if flags.intersects(ModifierFlags::Private)
        || n.name()
            .is_some_and(|name| name.kind() == K::PrivateIdentifier)
    {
        Visibility::Private
    } else if flags.intersects(ModifierFlags::Protected) {
        Visibility::Protected
    } else {
        Visibility::Public
    }
}

fn docs(n: Decl, file: File) -> String {
    let owner = if n.kind() == K::VariableDeclaration {
        n.parent().and_then(|p| p.parent()).unwrap_or(n)
    } else {
        n
    };
    let Some(&doc) = owner.jsdoc(None).last() else {
        return String::new();
    };

    let raw = &file.text()
        [doc.pos().expect_source("comment") as usize..doc.end().expect_source("comment") as usize];
    clean_doc(raw)
}

pub(super) fn clean_doc(raw: &str) -> String {
    let raw = raw.trim().trim_start_matches("/**").trim_end_matches("*/");
    raw.lines()
        .map(|line| {
            let line = line.trim_start();
            line.strip_prefix('*')
                .map_or(line, |s| s.strip_prefix(' ').unwrap_or(s))
        })
        .collect::<Vec<_>>()
        .join("\n")
        .trim()
        .into()
}

impl Reader<'_> {
    pub(super) fn source(&self, file: File, start: u32, end: u32) -> Option<Source> {
        let position = |offset| {
            let (row, col) = scanner::get_ecma_line_and_utf16_character_of_position(&*file, offset);
            [row as u64 + 1, col as u64 + 1]
        };
        Some(Source {
            file: self.roots.get(&file)?.clone(),
            start: position(start),
            end: position(end),
            url: None,
        })
    }
    pub(super) fn resolve(&mut self, sym: Sym) -> Sym {
        if sym.flags.get().intersects(SymbolFlags::Alias) {
            self.checker.get_aliased_symbol(sym)
        } else {
            sym
        }
    }

    // The TypeScript API orders module exports by declaration location.
    // Match it before traversal so references, diagnostics and exports all
    // follow the same discovery order, including across wildcard exports.
    fn ordered_exports(&mut self, module: Sym) -> Vec<Sym> {
        let mut exports = self.checker.get_exports_of_module_exported(module);
        exports.sort_by(|&a, &b| self.checker.compare_symbols_exported(Some(a), Some(b)));
        exports
    }

    pub(super) fn collect_exports(&mut self, file: File, route: usize) {
        let Some(module) = file.symbol() else { return };
        let mut stars = HashMap::new();
        for &statement in file.statements().nodes() {
            // CommonJS export assignments expose the namespace itself.
            // Its members are expanded below the "export=" route.
            if statement.kind() == K::ExportAssignment
                && statement.as_export_assignment().is_export_equals
            {
                let expression = statement.as_export_assignment().expression();
                if let Some(binding) = self.checker.get_symbol_at_location_exported(expression) {
                    for &decl in binding.declarations() {
                        if let Some(local) = self.collect(decl, None) {
                            self.export(local, vec!["export=".into()], route, false, None);
                        }
                    }
                }
                return;
            }
            if statement.kind() != K::ExportDeclaration {
                continue;
            }
            let export = statement.as_export_declaration();
            if export.export_clause.is_none()
                && let Some(spec) = export.module_specifier
                && let Some(origin) = self.checker.get_symbol_at_location_exported(spec)
            {
                for item in self.checker.get_exports_of_module_exported(origin) {
                    stars.entry(item).or_insert(statement);
                }
            }
        }
        for sym in self.ordered_exports(module) {
            let resolved = self.resolve(sym);
            let star = stars.get(&sym).or_else(|| stars.get(&resolved)).copied();
            let type_only = star.is_some_and(|d| d.as_export_declaration().is_type_only)
                || sym.declarations().first().is_some_and(|n| {
                    n.kind() == K::ExportSpecifier
                        && (n.as_export_specifier().is_type_only
                            || n.parent().and_then(|p| p.parent()).is_some_and(|d| {
                                d.kind() == K::ExportDeclaration
                                    && d.as_export_declaration().is_type_only
                            }))
                });
            if let Some(&alias) = sym
                .declarations()
                .first()
                .filter(|d| d.kind() == K::NamespaceExport)
                && ast::get_source_file_of_node(alias).is_some_and(|f| self.roots.contains_key(&f))
            {
                if self.rollup
                    && let Some(spec) = alias
                        .parent()
                        .and_then(|p| p.as_export_declaration().module_specifier)
                    && let Some(&decl) = resolved.declarations().first()
                    && !text(spec).trim_matches(['\'', '"']).starts_with('.')
                    && let Some(reference) = self.external_ref(decl, resolved)
                {
                    self.exports.push(CompilerExport {
                        entry_index: route,
                        path: vec![sym.name().into()],
                        reference,
                        type_only,
                        binding: Some(templates::external(spec, "*".into())),
                        namespace: None,
                    });
                    continue;
                }
                // Discover members before the namespace, but emit the namespace
                // export first, as the bridge does for export * as ns.
                let mut members = Vec::new();
                let mut namespace = self.rollup.then(Vec::new);
                for item in self.ordered_exports(resolved) {
                    let target = self.resolve(item);
                    for &decl in target.declarations() {
                        if let Some(local) = self.collect(decl, None) {
                            members.push((local, item.name()));
                            if let Some(namespace) = &mut namespace {
                                let flags = target.flags.get();
                                namespace.push(crate::rollup::NamespaceMember {
                                    local,
                                    name: item.name().into(),
                                    is_type: flags.intersects(SymbolFlags::Type),
                                    is_value: flags.intersects(SymbolFlags::Value),
                                    is_namespace: flags.intersects(SymbolFlags::Namespace),
                                    generic_names: generics(decl)
                                        .iter()
                                        .filter_map(|n| n.name().map(text))
                                        .collect(),
                                });
                            }
                        }
                    }
                }
                let Some(index) = self.collect(alias, None) else {
                    continue;
                };
                if ast::get_source_file_of_node(alias) != Some(file)
                    && let Some(star) = star
                    && star
                        .as_export_declaration()
                        .module_specifier
                        .is_some_and(|s| !text(s).trim_matches(['\'', '"']).starts_with('.'))
                    && let Some(source) = self.source(
                        file,
                        scanner::get_token_pos_of_node(star, file, false),
                        star.end().expect_source("export"),
                    )
                {
                    self.nodes[index].source = source;
                }
                self.export(index, vec![sym.name().into()], route, type_only, namespace);
                for (local, name) in members {
                    self.export(
                        local,
                        vec![sym.name().into(), name.into()],
                        route,
                        type_only,
                        None,
                    );
                }
                continue;
            }
            for &decl in resolved.declarations() {
                if let Some(local) = self.collect(decl, None) {
                    self.export(local, vec![sym.name().into()], route, type_only, None);
                } else if let Some(mut reference) = self.external_ref(decl, resolved) {
                    // Use the dependency's public export name, even when
                    // its declarations were bundled under a private alias.
                    let named = sym.declarations().first().copied().filter(|d| {
                        d.kind() == K::ExportSpecifier
                            && ast::get_source_file_of_node(*d) == Some(file)
                    });
                    let direct = named.and_then(|d| {
                        d.parent()?
                            .parent()?
                            .as_export_declaration()
                            .module_specifier
                    });
                    let specifier = direct
                        .or_else(|| star.and_then(|s| s.as_export_declaration().module_specifier));
                    let member = direct
                        .and_then(|_| named?.as_export_specifier().property_name)
                        .map(text)
                        .unwrap_or_else(|| sym.name().into());
                    if let CompilerReference::External(r) = &mut reference
                        && let Some(specifier) = specifier
                        && set_subpath(r, specifier)
                    {
                        r.path = vec![member.clone()];
                    }
                    self.exports.push(CompilerExport {
                        entry_index: route,
                        path: vec![sym.name().into()],
                        reference,
                        type_only,
                        binding: specifier.map(|spec| templates::external(spec, member)),
                        namespace: None,
                    });
                }
            }
        }
    }

    fn export(
        &mut self,
        index: usize,
        path: Vec<String>,
        route: usize,
        type_only: bool,
        namespace: Option<Vec<crate::rollup::NamespaceMember>>,
    ) {
        let n = &self.nodes[index];
        if n.visibility == Visibility::Private || n.kind == "type-parameter" {
            return;
        }

        self.exports.push(CompilerExport {
            entry_index: route,
            path,
            reference: CompilerReference::Local { local: index },
            type_only,
            binding: None,
            namespace,
        });
    }

    pub(super) fn external_ref(&mut self, n: Decl, sym: Sym) -> Option<CompilerReference> {
        let file = ast::get_source_file_of_node(n)?;

        let (package, path, url) = if let Some(id) = self.external.get(&file) {
            let qualified = self.checker.get_fully_qualified_name_exported(sym);
            let qualified = ast::escape_all_internal_symbol_names(&qualified);
            let path = qualified
                .rsplit_once("\".")
                .map_or(qualified.as_str(), |(_, p)| p);

            (
                id.clone(),
                if n.kind() == K::SourceFile {
                    vec![]
                } else {
                    path.split('.').map(String::from).collect()
                },
                None,
            )
        } else if file.file_name().starts_with("bundled:") {
            let name = file.file_name().rsplit('/').next()?;
            (
                PackageSelector {
                    ecosystem: Some(Ecosystem::Npm),
                    name: "typescript".into(),
                    version: Some(tsrs_core::version().into()),
                },
                vec![if sym.name().starts_with("\u{7f}@") {
                    n.name()
                        .map(text)
                        .unwrap_or_else(|| ast::escape_internal_symbol_name(sym.name()))
                } else {
                    ast::escape_internal_symbol_name(sym.name())
                }],
                Some(format!(
                    "https://github.com/microsoft/TypeScript/blob/715a8bf8d11b6ffac48be74167ea8caefa09e7a7/tsc/internal/bundled/libs/{name}"
                )),
            )
        } else {
            return None;
        };
        Some(CompilerReference::External(Box::new(Reference {
            package: Some(package),
            path,
            kind: url.as_ref().and_then(|_| kind(n)).map(String::from),
            url,
            absolute: true,
            ..Default::default()
        })))
    }
    pub(super) fn reference(&mut self, decl: Decl, sym: Sym) -> Option<CompilerReference> {
        self.collect(decl, None)
            .map(|local| CompilerReference::Local { local })
            .or_else(|| self.external_ref(decl, sym))
    }

    pub(super) fn collect(&mut self, n: Decl, parent: Option<usize>) -> Option<usize> {
        if let Some(&i) = self.ids.get(&n) {
            // Namespace aliases can re-export an ancestor or themselves.
            let mut ancestor = parent;
            while let Some(id) = ancestor {
                if id == i {
                    return None;
                }
                ancestor = self.nodes[id].parent;
            }
            if self.nodes[i].parent.is_none() {
                self.nodes[i].parent = parent;
            }
            return Some(i);
        }
        let kind = kind(n)?;
        let parent = if n.kind() == K::TypeParameter {
            Some(parent.or_else(|| self.ids.get(&n.parent()?).copied())?)
        } else {
            parent
        };
        let file = ast::get_source_file_of_node(n)?;
        let start = scanner::get_token_pos_of_node(n, file, false);
        let source = self.source(file, start, n.end().expect_source("parsed declaration"))?;
        let index = self.nodes.len();
        self.ids.insert(n, index);
        let name = n
            .name()
            .map(|name| text(name).trim_matches(['\'', '"']).to_owned())
            .unwrap_or_else(|| kind.into());
        let binding = n
            .name()
            .and_then(|name| self.checker.get_symbol_at_location_exported(name))
            .map(|s| *self.bindings.entry(s).or_insert(index));
        self.nodes.push(Node {
            name,
            kind: kind.into(),
            parent,
            source,
            visibility: visibility(n),
            is_static: ast::get_combined_modifier_flags(n).intersects(ModifierFlags::Static),
            binding,
            signature: Signature::default(),
            signature_types: Default::default(),
            markdown: docs(n, file),
            references: vec![],
            merged_with: vec![],
            events: vec![],
            inherited_members: vec![],
            inherited_property_types: vec![],
            children: vec![],
            template: None,
        });

        if n.kind() == K::NamespaceExport {
            let node = &mut self.nodes[index];
            node.signature.text = format!("namespace {}", node.name);
            node.binding = None;
            return Some(index);
        }
        let mut children = generics(n).to_vec();
        if has_members(n) {
            children.extend(n.members());
        }
        if n.kind() == K::TypeAliasDeclaration
            && let Some(t) = n.type_node().filter(|t| t.kind() == K::TypeLiteral)
        {
            children.extend(t.members());
        }
        if n.kind() == K::ModuleDeclaration
            && let Some(symbol) = n.symbol()
        {
            for member in self.ordered_exports(symbol) {
                children.extend(self.resolve(member).declarations());
            }
        }
        for child in children {
            if let Some(i) = self.collect(child, Some(index)) {
                self.nodes[index].children.push(i);
            }
        }
        self.signature(index, n, file, start);
        self.inherit(index, n);
        if n.kind() == K::ClassDeclaration {
            self.events(index, n);
        }
        if matches!(n.kind(), K::ClassDeclaration | K::InterfaceDeclaration) {
            self.rendered.clear();
        }
        Some(index)
    }
}

pub(super) fn generics(n: Decl) -> &'static [Decl] {
    if matches!(
        n.kind(),
        K::ClassDeclaration | K::InterfaceDeclaration | K::TypeAliasDeclaration
    ) || n.function_like_data().is_some()
    {
        n.type_parameters()
    } else {
        &[]
    }
}
pub(super) fn has_members(n: Decl) -> bool {
    matches!(
        n.kind(),
        K::ClassDeclaration | K::InterfaceDeclaration | K::EnumDeclaration
    )
}
