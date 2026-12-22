const { symbolDeclarations } = require("./bindings.cjs");

// TypeScript positions refer to UTF-16 code units. The Rust renderer uses UTF-8.
function declarationTemplate(ts, checker, node, indexFor) {
  const file = node.getSourceFile();
  const variable = ts.isVariableDeclaration(node);
  const top = node.parent === file || variable && node.parent.parent.parent === file;
  if (!top) return undefined;

  const sourceStart = node.getStart(file);
  const source = node.getText(file);
  const position = offset => Buffer.byteLength(source.slice(0, offset - sourceStart));
  const span = (start, end) => ({ start: position(start), end: position(end) });
  const edits = [];
  const modifierNodes = new Set();
  const children = [];
  const identifier = node.name && ts.isIdentifier(node.name) ? node.name : undefined;
  const unit = identifier && checker.getSymbolAtLocation(identifier);
  const requiresDeclare = variable || ts.isClassDeclaration(node) || ts.isFunctionDeclaration(node)
    || ts.isEnumDeclaration(node) || ts.isModuleDeclaration(node);
  const flags = variable ? node.parent.flags : 0;
  const prefix = variable
    ? `declare ${flags & ts.NodeFlags.Const ? "const" : flags & ts.NodeFlags.Let ? "let" : "var"} `
    : requiresDeclare ? "declare " : "";
  const suffix = variable ? ";" : "";
  const name = identifier?.text;
  if (unit) edits.push({ ...span(identifier.getStart(file), identifier.getEnd()), local: indexFor(node) });

  for (const modifier of ts.canHaveModifiers(node) ? ts.getModifiers(node) ?? [] : []) {
    if ([ts.SyntaxKind.ExportKeyword, ts.SyntaxKind.DefaultKeyword, ts.SyntaxKind.DeclareKeyword].includes(modifier.kind)) {
      edits.push(span(modifier.getStart(file), modifier.getEnd()));
      modifierNodes.add(modifier);
    }
  }
  if (!name && (ts.isClassDeclaration(node) || ts.isFunctionDeclaration(node))) {
    const keyword = node.getChildren(file).find(child => child.kind === ts.SyntaxKind.ClassKeyword || child.kind === ts.SyntaxKind.FunctionKeyword);
    if (keyword) edits.push({ ...span(keyword.getEnd(), keyword.getEnd()), local: indexFor(node), leading_space: true });
  }

  function visit(child) {
    if (child === identifier || modifierNodes.has(child)) return;

    const anyMember = indexFor(child);
    if (anyMember !== undefined) {
      const next = ts.isEnumMember(child) && ts.findNextToken?.(child, child.parent, file);
      const end = next?.kind === ts.SyntaxKind.CommaToken ? next.getEnd() : child.getEnd();
      children.push({ ...span(Math.max(sourceStart, child.getFullStart()), end), local: anyMember });
    }

    if (ts.isIdentifier(child) || ts.isQualifiedName(child) || ts.isPropertyAccessExpression(child)) {
      const key = ts.isQualifiedName(child) ? child.right : ts.isPropertyAccessExpression(child) ? child.name : child;
      let symbol = checker.getSymbolAtLocation(key);
      if (symbol) {
        const alias = symbol.flags & ts.SymbolFlags.Alias ? importedBinding(ts, symbol) : undefined;
        if (symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
        const declarations = symbolDeclarations(symbol);
        const declared = declarations.find(candidate => {
          const sourceFile = candidate.getSourceFile();
          return candidate.parent === sourceFile || ts.isVariableDeclaration(candidate) && candidate.parent.parent.parent === sourceFile;
        });
        const local = declared && indexFor(declared);
        const isBindingName = declarations.some(declaration => declaration.name === child);
        if (!isBindingName && local !== undefined) {
          edits.push({ ...span(child.getStart(file), child.getEnd()), local });
          return;
        }
        if (!isBindingName && alias && !alias.specifier.startsWith(".")) {
          edits.push({ ...span(child.getStart(file), child.getEnd()), external: alias });
          return;
        }
      }
    }
    ts.forEachChild(child, visit);
  }
  ts.forEachChild(node, visit);
  return { source, name, prefix, suffix, edits, children };
}

function importedBinding(ts, symbol) {
  const [declaration] = symbolDeclarations(symbol);
  if (!declaration) return undefined;
  if (ts.isImportSpecifier(declaration)) {
    const statement = declaration.parent.parent.parent;
    return { specifier: statement.moduleSpecifier.text, member: declaration.propertyName?.text ?? declaration.name.text };
  }
  if (ts.isImportClause(declaration) && declaration.name) {
    return { specifier: declaration.parent.moduleSpecifier.text, member: "default" };
  }
  if (ts.isNamespaceImport(declaration)) {
    return { specifier: declaration.parent.parent.moduleSpecifier.text, member: "*" };
  }
  return undefined;
}

module.exports = { declarationTemplate };
