function declarationKind(ts, node) {
  if (ts.isModuleDeclaration(node)) return "namespace";
  if (ts.isTypeParameterDeclaration(node)) return "type-parameter";
  if (ts.isClassDeclaration(node)) return "class";
  if (ts.isInterfaceDeclaration(node)) return "interface";
  if (ts.isEnumDeclaration(node)) return "enum";
  if (ts.isEnumMember(node)) return "enum-member";
  if (ts.isFunctionDeclaration(node)) return "function";
  if (ts.isMethodDeclaration(node) || ts.isMethodSignature(node)) return "method";
  if (ts.isConstructorDeclaration(node) || ts.isConstructSignatureDeclaration(node)) return "constructor";
  if (ts.isCallSignatureDeclaration(node)) return "call-signature";
  if (ts.isIndexSignatureDeclaration(node)) return "index-signature";
  if (ts.isGetAccessorDeclaration(node)) return "getter";
  if (ts.isSetAccessorDeclaration(node)) return "setter";
  if (ts.isVariableDeclaration(node)) return "variable";
  if (ts.isTypeAliasDeclaration(node)) return "type-alias";
  if (ts.isPropertyDeclaration(node) || ts.isPropertySignature(node)) return "property";
  return undefined;
}

function excerpt(ts, node) {
  const file = node.getSourceFile();
  if (ts.isVariableDeclaration(node)) {
    const flags = node.parent.flags;
    const keyword = flags & ts.NodeFlags.Const ? "const" : flags & ts.NodeFlags.Let ? "let" : "var";
    return `${keyword} ${node.getText(file)};`;
  }
  if (node.members || ts.isModuleDeclaration(node)) {
    const body = node.getChildren(file).find(child => child.kind === ts.SyntaxKind.OpenBraceToken) ?? node.body;
    if (body) return file.text.slice(node.getStart(file), body.getStart(file)).trimEnd();
  }
  return node.getText(file);
}

function cleanDoc(comment) {
  return comment.split(/\r?\n/).map((line, index, lines) => {
    if (index === 0) line = line.replace(/^\/\*\* ?/, "");
    if (index === lines.length - 1) line = line.replace(/\s*\*\/$/, "");
    return line.replace(/^\s*\* ?/, "");
  }).join("\n").trim();
}

function docs(ts, node) {
  const jsdoc = node.jsDoc ?? (ts.isVariableDeclaration(node) ? node.parent.parent.jsDoc : undefined);
  return jsdoc?.length ? cleanDoc(jsdoc.at(-1).getText()) : "";
}

function packageDocs(ts, file) {
  if (!file) return "";
  const comments = ts.getLeadingCommentRanges(file.text, 0) ?? [];
  const first = comments.map(comment => file.text.slice(comment.pos, comment.end))
    .find(comment => comment.startsWith("/**"));
  return first && /(?:^|\s)@packageDocumentation\b/.test(first) ? cleanDoc(first) : "";
}

function signatures(ts, node) {
  const type = node.type ?? node.initializer;
  return {
    text: excerpt(ts, node),
    parameters: node.parameters?.map(parameter => ({
      name: parameter.name.getText(),
      type_text: parameter.type?.getText() ?? "any",
      optional: Boolean(parameter.questionToken || parameter.initializer),
      variadic: Boolean(parameter.dotDotDotToken),
      default: parameterDefault(ts, parameter),
    })) ?? [],
    type_parameters: node.typeParameters?.map(param => param.getText()) ?? [],
    result: type?.getText(),
  };
}

function parameterDefault(ts, parameter) {
  if (parameter.initializer) return { text: parameter.initializer.getText(), origin: "source" };
  for (const tag of ts.getJSDocParameterTags(parameter)) {
    if (!tag.isBracketed) continue;
    const remainder = tag.getSourceFile().text.slice(tag.name.end, tag.end);
    const value = remainder.match(/^\s*=\s*((?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^\]])+)\]/);
    if (value?.[1].trim()) return { text: value[1].trim(), origin: "documentation" };
  }
  return undefined;
}

function visibility(ts, node) {
  const flags = ts.getCombinedModifierFlags(node);
  if (flags & ts.ModifierFlags.Private || node.name && ts.isPrivateIdentifier(node.name)) return "private";
  if (flags & ts.ModifierFlags.Protected) return "protected";
  return "public";
}

module.exports = { declarationKind, docs, packageDocs, signatures, visibility, parameterDefault };
