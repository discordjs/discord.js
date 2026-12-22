//! Source comments for declaration models. Only owned documentation crosses
//! the parser thread boundary. The source AST is released after each file.
use anyhow::{Context, Result};
use grain_model::{ApiModel, DocNode, DocSection, Documentation, Event, Parameter};
use serde_json::json;
use std::{collections::HashMap, fs, path::Path};
use tsrs_ast::{Kind as K, Node, SourceFile, SourceFileParseOptions};
use tsrs_core::{P, ScriptKind, arena::Region};

struct Comment {
    markdown: String,
    sections: Vec<DocSection>,
    parameters: Vec<Parameter>,
    file: String,
    line: usize,
    declaration_line: usize,
    internal: bool,
}

#[derive(Default)]
pub struct SourceDocs {
    declarations: HashMap<String, Comment>,
    events: HashMap<String, Comment>,
    bases: HashMap<String, String>,
}

impl SourceDocs {
    pub fn read(root: &Path) -> Result<Self> {
        let _time = grain_core::profile::phase("jsdoc.read");
        let mut docs = Self::default();
        docs.directory(root, root)?;
        Ok(docs)
    }
    fn directory(&mut self, root: &Path, dir: &Path) -> Result<()> {
        let mut items = fs::read_dir(dir)?.collect::<std::io::Result<Vec<_>>>()?;
        items.sort_by_cached_key(|item| item.file_name().to_string_lossy().to_lowercase());
        for item in items {
            let path = item.path();
            let kind = item.file_type()?;
            if kind.is_dir() {
                self.directory(root, &path)?;
            } else if kind.is_file()
                && matches!(
                    path.extension().and_then(|s| s.to_str()),
                    Some("js" | "cjs" | "mjs")
                )
            {
                let source = fs::read_to_string(&path)?;
                if !source.contains("/**") {
                    continue;
                }
                let name = path
                    .strip_prefix(root)?
                    .to_string_lossy()
                    .replace('\\', "/");
                self.parse(&name, &source);
            }
        }
        Ok(())
    }
    fn parse(&mut self, name: &str, source: &str) {
        let region = Region::new_scratch(256 * 1024);
        let _guard = region.enter();
        let file = tsrs_parser::parse_source_file(
            SourceFileParseOptions {
                file_name: format!("/{name}"),
                ..Default::default()
            },
            source,
            ScriptKind::JS,
        );
        for &node in file.statements().nodes() {
            self.visit(file, node, name);
        }
        // File-level @event blocks can attach to the EOF token.
        self.visit(file, file.end_of_file_token, name);
    }
    fn visit(&mut self, file: P<SourceFile>, node: P<Node>, name: &str) {
        if node.kind() == K::ClassDeclaration
            && let Some(class) = node.name()
            && let Some(base) = tsrs_ast::get_extends_heritage_clause_elements(node).first()
        {
            let expr = base.as_expression_with_type_arguments().expression;
            if expr.kind() == K::Identifier {
                self.bases.insert(class.text().into(), expr.text().into());
            }
        }
        for &doc in node.jsdoc(Some(file.get())) {
            let markdown = comment(doc);
            let tags = doc.as_jsdoc().tags.map(|t| t.nodes()).unwrap_or_default();
            let event = tags
                .iter()
                .find(|tag| tag.tag_name().text() == "event")
                .and_then(|&t| comment(t).split_whitespace().next().map(String::from));
            // A typedef can have no prose and still supply the source location.
            let typedef = tags
                .iter()
                .find(|t| t.kind() == K::JSDocTypedefTag)
                .and_then(|t| t.as_jsdoc_typedef_tag().name())
                .map(tsrs_scanner::get_text_of_node);
            let is_event = event.is_some();
            let (map, key) = if let Some(key) = event {
                (&mut self.events, key)
            } else if let Some(key) = typedef {
                (&mut self.declarations, key)
            } else if !markdown.is_empty()
                && let Some(key) = declaration(node)
            {
                (&mut self.declarations, key)
            } else {
                continue;
            };
            let start = doc.pos().expect_source("source comment") as usize;
            let raw = &file.text()[start..doc.end().expect_source("source comment") as usize];
            let pos = (start + raw.len() - raw.trim_start().len()) as u32;
            let (line, _) =
                tsrs_scanner::get_ecma_line_and_utf16_character_of_position(&*file, pos);
            let token = tsrs_scanner::get_token_pos_of_node(node, file, false);
            let declaration_line = tsrs_scanner::get_ecma_line_of_position(&*file, token) + 1;
            map.entry(key).or_insert_with(|| Comment {
                declaration_line,
                internal: tags
                    .iter()
                    .any(|tag| matches!(tag.tag_name().text(), "internal" | "private" | "ignore")),
                markdown,
                file: name.into(),
                line: line + 1,
                parameters: tags
                    .iter()
                    .filter(|t| is_event && t.kind() == K::JSDocParameterTag)
                    .filter_map(|&t| event_parameter(t))
                    .collect(),
                sections: tags
                    .iter()
                    .filter_map(|&t| {
                        let (kind, name) = match t.kind() {
                            K::JSDocParameterTag => {
                                ("param", t.name().map(tsrs_scanner::get_text_of_node))
                            }
                            K::JSDocReturnTag => ("returns", None),
                            _ if t.tag_name().text() == "example" => ("example", None),
                            _ => return None,
                        };
                        Some(DocSection {
                            kind: kind.into(),
                            name,
                            markdown: comment(t),
                        })
                    })
                    .collect(),
            });
        }
        node.for_each_child(&mut |child| {
            self.visit(file, child, name);
            false
        });
    }
    pub fn apply(self, model: &mut ApiModel, coordinate: &str) -> Result<()> {
        let package = model
            .packages
            .iter_mut()
            .find(|p| p.id.coordinate() == coordinate)
            .with_context(|| format!("unknown JSDoc package {coordinate}"))?;
        let mut emitters = HashMap::new();
        for symbol in &package.symbols {
            for edge in &symbol.relations {
                if edge.kind == "emits"
                    && let Some(id) = &edge.target.target
                {
                    emitters
                        .entry(id.clone())
                        .or_insert_with(Vec::new)
                        .push(symbol.path.join("."));
                }
            }
        }
        // Some emitters have only JSDoc events. Preserve checker payloads
        // when present and append only explicitly named owner#event tags.
        let mut by_owner = HashMap::<_, Vec<_>>::new();
        for (key, doc) in &self.events {
            if let Some((owner, name)) = key.split_once('#')
                && !name.is_empty()
            {
                by_owner.entry(owner).or_default().push((name, doc));
            }
        }
        for events in by_owner.values_mut() {
            events.sort_by_key(|(name, _)| *name);
        }
        for symbol in &mut package.symbols {
            if symbol.kind == "class" {
                // Visit derived classes first so an override wins. Source files
                // can contain cycles even when the declaration graph is valid.
                let path = symbol.path.join(".");
                let mut seen = std::collections::HashSet::new();
                let owners = std::iter::successors(Some(&path), |key| self.bases.get(*key))
                    .take_while(|key| seen.insert(*key));
                for &(name, doc) in owners
                    .filter_map(|key| by_owner.get(key.as_str()))
                    .flatten()
                {
                    if symbol.events.iter().any(|event| event.name == name) {
                        continue;
                    }
                    symbol.events.push(Event {
                        name: name.into(),
                        target: None,
                        parameters: doc.parameters.clone(),
                    });
                    symbol
                        .extensions
                        .entry("jsdoc_events".to_owned())
                        .or_insert_with(|| json!({}))[name] =
                        json!({"source":{"file":doc.file,"line":doc.line},"summary":doc.markdown});
                }
            }
            let mut doc = None;
            if matches!(
                symbol.kind.as_str(),
                "class" | "constructor" | "method" | "property" | "interface" | "type-alias"
            ) {
                doc = self.declarations.get(&symbol.path.join("."));
            }
            if let Some(owners) = emitters.get(&symbol.id) {
                doc = owners
                    .iter()
                    .find_map(|owner| self.events.get(&format!("{owner}#{}", symbol.name)))
                    .or(doc);
            }
            if let Some(doc) = doc {
                if symbol.documentation.summary.is_empty() && !doc.markdown.is_empty() {
                    doc.apply(&mut symbol.documentation);
                }
                symbol.extensions.insert(
                    "jsdoc".into(),
                    json!({"source":{"file":doc.file,"line":doc.line}}),
                );
            }
        }
        Ok(())
    }
}

mod mapped;
pub use mapped::enrich_mapped;
#[cfg(target_arch = "wasm32")]
pub(crate) use mapped::enrich_sources;

fn event_parameter(tag: P<Node>) -> Option<Parameter> {
    let raw = tag
        .type_expression()
        .map(tsrs_scanner::get_text_of_node)
        .unwrap_or_default();
    let ty = raw
        .strip_prefix('{')
        .and_then(|s| s.strip_suffix('}'))
        .unwrap_or(&raw);
    Some(Parameter {
        name: tsrs_scanner::get_text_of_node(tag.name()?),
        type_text: ty.trim_start_matches("...").into(),
        optional: tag.as_jsdoc_parameter_or_property_tag().is_bracketed,
        variadic: ty.starts_with("..."),
        r#type: None,
        default: None,
    })
}

fn comment(node: P<Node>) -> String {
    node.comments()
        .iter()
        .map(|&n| {
            if tsrs_ast::is_jsdoc_link_like(n) {
                let raw = tsrs_scanner::get_text_of_node(n);
                if let Some((_, label)) = raw.trim_end_matches('}').split_once(char::is_whitespace)
                {
                    return label.rsplit('|').next().unwrap_or(label).trim().to_string();
                }
            }
            n.text().to_string()
        })
        .collect::<String>()
        .trim()
        .into()
}

fn declaration(node: P<Node>) -> Option<String> {
    if node.kind() == K::FunctionDeclaration {
        return node.name().map(|n| n.text().into());
    }
    if node.kind() == K::ExpressionStatement {
        let statement = tsrs_scanner::get_text_of_node(node);
        let (property, _) = statement.strip_prefix("this.")?.split_once('=')?;
        let property = property.trim();
        if property.is_empty()
            || !property
                .chars()
                .all(|c| c.is_alphanumeric() || c == '_' || c == '$')
        {
            return None;
        }
        let constructor = node.parent()?.parent()?;
        if constructor.kind() == K::Constructor {
            return Some(format!(
                "{}.{property}",
                constructor.parent()?.name()?.text()
            ));
        }
        return None;
    }
    if node.kind() == K::ClassDeclaration {
        return node.name().map(|n| n.text().into());
    }
    let parent = node.parent().filter(|p| p.kind() == K::ClassDeclaration)?;
    let name = if node.kind() == K::Constructor {
        "constructor"
    } else {
        let name = node.name()?;
        if !matches!(
            name.kind(),
            K::Identifier | K::PrivateIdentifier | K::StringLiteral | K::NumericLiteral
        ) {
            return None;
        }
        name.text()
    };
    Some(format!("{}.{name}", parent.name()?.text()))
}

fn paragraphs(text: &str) -> Vec<DocNode> {
    text.split("\n\n")
        .filter(|p| !p.is_empty())
        .map(|p| DocNode {
            kind: "paragraph".into(),
            children: vec![DocNode {
                kind: "text".into(),
                text: Some(p.into()),
                ..Default::default()
            }],
            ..Default::default()
        })
        .collect()
}

impl Comment {
    fn apply(&self, docs: &mut Documentation) {
        docs.markdown = self.markdown.clone();
        docs.summary = self
            .markdown
            .split("\n\n")
            .next()
            .unwrap_or_default()
            .into();
        docs.sections = self.sections.clone();
        docs.content = paragraphs(&self.markdown);
        for section in &self.sections {
            let mut node = DocNode {
                kind: "section".into(),
                ..Default::default()
            };
            node.attributes.insert("role".into(), json!(section.kind));
            if let Some(name) = &section.name {
                node.attributes.insert("name".into(), json!(name));
            }
            node.children = if section.kind == "example" {
                vec![DocNode {
                    kind: "code-block".into(),
                    text: Some(section.markdown.clone()),
                    attributes: [("language".into(), json!("javascript"))].into(),
                    ..Default::default()
                }]
            } else {
                paragraphs(&section.markdown)
            };
            docs.content.push(node);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_method_sections_and_trailing_events() -> Result<()> {
        let dir = tempfile::tempdir()?;
        fs::write(
            dir.path().join("client.js"),
            r#"class Client {

  /** Send text.
   * @param {string} value The text.
   * @returns {boolean} Whether sent.
   * @example client.send("hi")
   */
  send(value) {}
}

class Child extends Client {}
/** @typedef {Object} Settings */

/** Ready to send.
 * @event Client#ready
 * @param {...string} args Values
 */
"#,
        )?;
        let docs = SourceDocs::read(dir.path())?;
        assert_eq!(docs.bases["Child"], "Client");
        let method = &docs.declarations["Client.send"];
        assert_eq!(method.file, "client.js");
        assert_eq!(method.line, 3);
        let mut result = Documentation::default();
        method.apply(&mut result);
        assert_eq!(result.summary, "Send text.");
        assert_eq!(result.sections[0].name.as_deref(), Some("value"));
        assert_eq!(result.sections[1].kind, "returns");
        assert_eq!(result.examples()[0].language, Some("javascript"));
        assert!(docs.declarations.contains_key("Settings"));
        let args = &docs.events["Client#ready"].parameters[0];
        assert!(args.variadic);
        assert_eq!(args.type_text, "string");
        assert_eq!(docs.events["Client#ready"].markdown, "Ready to send.");
        Ok(())
    }
}
