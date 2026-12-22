use super::*;
use scanner::get_text_of_node as text;
use tsrs_checker::ElementFlags;

impl Reader<'_> {
    fn event_map(&mut self, n: Decl) -> Option<Decl> {
        if let Some(base) = ast::get_extends_heritage_clause_elements(n).first() {
            let expr = base.as_expression_with_type_arguments().expression;
            if let Some(sym) = self.checker.get_symbol_at_location_exported(expr)
                && matches!(
                    self.resolve(sym).name(),
                    "EventEmitter" | "AsyncEventEmitter"
                )
                && let Some(&arg) = base.type_arguments().first()
            {
                return Some(arg);
            }
        }
        // Recognize on<K extends keyof Events>(key: K, listener: (...args: Events[K]) => void).
        for &m in n.members() {
            if m.kind() != K::MethodDeclaration
                || ast::get_combined_modifier_flags(m).intersects(ast::ModifierFlags::Static)
                || !m.name().is_some_and(|name| {
                    matches!(text(name).as_str(), "on" | "once" | "addListener")
                })
            {
                continue;
            }
            let [event, listener, ..] = m.parameters() else {
                continue;
            };
            let Some(listener) = listener.type_node().filter(|t| t.kind() == K::FunctionType)
            else {
                continue;
            };
            let Some(args) = listener
                .parameters()
                .first()
                .filter(|a| a.as_parameter_declaration().dot_dot_dot_token().is_some())
                .and_then(|a| a.type_node())
                .filter(|t| t.kind() == K::IndexedAccessType)
            else {
                continue;
            };
            let args = args.as_indexed_access_type_node();
            let Some(event) = event.type_node() else {
                continue;
            };
            let key = self.checker.get_type_at_location(event);
            if self.checker.get_type_at_location(args.index_type) != key {
                continue;
            }
            for &param in m.type_parameters() {
                if self.checker.get_type_at_location(param) == key
                    && let Some(c) = param
                        .as_type_parameter_declaration()
                        .constraint
                        .filter(|t| t.kind() == K::TypeOperator)
                    && c.as_type_operator_node().operator == K::KeyOfKeyword
                    && self
                        .checker
                        .get_type_at_location(c.as_type_operator_node().type_)
                        == self.checker.get_type_at_location(args.object_type)
                {
                    return Some(args.object_type);
                }
            }
        }
        None
    }
    pub(super) fn events(&mut self, index: usize, n: Decl) {
        let Some(map) = self.event_map(n) else { return };
        let ty = self.checker.get_type_at_location(map);
        for &property in self.checker.get_properties_of_type_exported(ty) {
            let Some(tuple) = self
                .checker
                .get_type_of_symbol_at_location(property, Some(n))
                .filter(|t| t.is_tuple_type())
            else {
                continue;
            };
            let Some(shape) = tuple.target() else {
                continue;
            };
            let mut parameters = vec![];
            let mut parameter_types = vec![];
            for (i, (&arg, info)) in self
                .checker
                .get_type_arguments_exported(tuple)
                .iter()
                .zip(shape.as_tuple_type().element_infos())
                .enumerate()
            {
                let mut value = self.semantic(arg, n);
                let flags = info.tuple_element_flags();
                if flags.intersects(ElementFlags::Rest) {
                    let mut array = CompilerType {
                        text: "Array<".into(),
                        ..Default::default()
                    };
                    array.append(&value);
                    array.text.push('>');
                    value = array;
                }
                let name = info
                    .labeled_declaration()
                    .and_then(|d| d.name())
                    .map(text)
                    .unwrap_or_else(|| format!("arg{}", i + 1));
                parameters.push(Parameter {
                    name,
                    type_text: value.text.clone(),
                    optional: flags.intersects(ElementFlags::Optional),
                    variadic: flags.intersects(ElementFlags::Variable),
                    default: None,
                    r#type: None,
                });
                parameter_types.push(value);
            }
            let target = property
                .value_declaration()
                .or_else(|| property.declarations().first().copied())
                .and_then(|d| self.reference(d, property));
            self.nodes[index].events.push(CompilerEvent {
                name: property.name().into(),
                target,
                parameters,
                parameter_types,
            });
        }
    }
}
