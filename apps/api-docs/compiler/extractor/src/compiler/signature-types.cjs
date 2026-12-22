function builtinTypeReferences(ts) {
  const names = ["any", "bigint", "boolean", "intrinsic", "never", "null", "number", "object", "string", "symbol", "undefined", "unknown", "void"];
  return new Map(names.flatMap(name => {
    const kind = ts.SyntaxKind[`${name[0].toUpperCase()}${name.slice(1)}Keyword`];
    return kind === undefined ? [] : [[kind, { kind: "builtin", path: [name], absolute: true }]];
  }));
}

function signatureTypes(ts, node, excerpt, referencesOf, indexOf, builtins) {
  function expression(type, text, prefix = 0) {
    if (!type) return undefined;
    const references = [];
    const file = type.getSourceFile();
    const start = type.getStart(file);
    const end = text === undefined ? type.end : start + text.length - prefix;
    // AST children normally appear in source order. Count each intervening
    // UTF-8 slice once, including any synthetic variable declaration prefix.
    const prefixBytes = prefix ? Buffer.byteLength(text.slice(0, prefix)) : 0;
    let previous = start;
    let bytes = prefixBytes;
    let needsDeduplication = false;
    function visit(child) {
      if (child.pos >= end) return;
      if (child.end <= end && child.parent?.name !== child) {
        const builtin = builtins.get(child.kind);
        const isName = ts.isIdentifier(child) || ts.isQualifiedName(child) || ts.isPropertyAccessExpression(child);
        const found = builtin && (child.kind !== ts.SyntaxKind.NullKeyword || child.parent?.kind === ts.SyntaxKind.LiteralType)
          ? [builtin] : isName ? referencesOf(child) : [];
        if (found.length) {
          const from = child.getStart(file);
          const spelling = child.getText(file);
          if (from < previous) {
            previous = start;
            bytes = prefixBytes;
            needsDeduplication = true;
          }
          const left = bytes + Buffer.byteLength(file.text.slice(previous, from));
          bytes = left + Buffer.byteLength(file.text.slice(from, child.end));
          previous = child.end;
          if (found.length > 1 || from === child.end) needsDeduplication = true;
          for (const reference of found) references.push({ spelling, span: [left, bytes], reference });
          // A qualified name already names its leaf declaration.
          return;
        }
      }
      ts.forEachChild(child, visit);
    }
    visit(type);
    const links = needsDeduplication
      ? [...new Map(references.map(link => [JSON.stringify(link), link])).values()]
      : references;
    return { text: text ?? type.getText(file), references: links };
  }

  const type = expression(node.type ?? (ts.isTypeParameterDeclaration(node) ? node.constraint : undefined));
  const callable = ts.isFunctionLike(node) || ts.isIndexSignatureDeclaration(node);
  return {
    excerpt: expression(node, excerpt, ts.isVariableDeclaration(node) ? excerpt.indexOf(" ") + 1 : 0),
    parameters: node.parameters?.map(parameter => expression(parameter.type)) ?? [],
    result: callable ? type : undefined,
    declared: callable ? undefined : type,
    generics: node.typeParameters?.map(parameter => ({
      name: parameter.name.text,
      declaration: parameter.getText(),
      binding: indexOf(parameter),
      bounds: parameter.constraint ? [expression(parameter.constraint)] : [],
      default: expression(parameter.defaultType ?? parameter.default),
    })) ?? [],
    heritage: node.heritageClauses?.flatMap(clause => clause.types.map(type => ({
      kind: clause.token === ts.SyntaxKind.ImplementsKeyword ? "implements" : "extends",
      type: expression(type),
    }))) ?? [],
  };
}

function lexicalTypeParameter(ts, declarations, use) {
  if (declarations.length < 2 || !declarations.every(ts.isTypeParameterDeclaration)) return undefined;
  for (let scope = use.parent; scope; scope = scope.parent) {
    const local = declarations.find(declaration => declaration.parent === scope);
    if (local) return local;
  }
  return undefined;
}

module.exports = { builtinTypeReferences, signatureTypes, lexicalTypeParameter };
