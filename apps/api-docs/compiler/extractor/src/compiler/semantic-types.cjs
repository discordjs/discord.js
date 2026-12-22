const typeFormat = ts => ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope;

function semanticType(ts, checker, type, scope, referenceFor, builtins, scanner, text = checker.typeToString(type, scope, typeFormat(ts))) {
  const candidates = new Map();
  const seen = new Set();
  function visit(current) {
    if (seen.has(current)) return;
    seen.add(current);
    const alias = current.getAliasSymbol?.() ?? current.aliasSymbol;
    const symbol = alias ?? current.getSymbol();
    if (symbol) {
      const links = candidates.get(symbol.name) ?? [];
      for (const reference of referenceFor(symbol)) {
        if (!links.some(link => JSON.stringify(link) === JSON.stringify(reference))) links.push(reference);
      }
      if (links.length) candidates.set(symbol.name, links);
    }
    const aliasArgs = alias ? current.getAliasTypeArguments?.() ?? current.aliasTypeArguments : undefined;
    const args = aliasArgs ?? (current.objectFlags & ts.ObjectFlags.Reference
      ? checker.getTypeArguments(current) : []);
    args.forEach(visit);
    if (!alias && current.flags & (ts.TypeFlags.Union | ts.TypeFlags.Intersection)) {
      (current.getTypes?.() ?? current.types).forEach(visit);
    }
    if (!alias && current.flags & ts.TypeFlags.IndexedAccess) {
      visit(current.getObjectType?.() ?? current.objectType);
      visit(current.getIndexType?.() ?? current.indexType);
    }
  }
  visit(type);
  // Reference discovery can recursively collect declarations. Only borrow the
  // shared scanner after those callbacks finish; scanning itself is synchronous.
  scanner.setText(text);
  const references = [];
  const placed = new Set();
  try {
    for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) {
      const spelling = scanner.getTokenText();
      const links = candidates.get(spelling);
      const builtin = builtins.get(token);
      if (!builtin && (token !== ts.SyntaxKind.Identifier || links?.length !== 1)) continue;
      const start = scanner.getTokenStart();
      const end = scanner.getTextPos();
      const before = text.slice(0, start);
      const after = text.slice(end);
      if (/^\s*\??\s*:/.test(after) && !/[.?]\s*$/.test(before)) continue;
      if (builtin && (/\.\s*$/.test(before) || /^\s*\??\s*\(/.test(after))) continue;
      const span = [start, end].map(offset => Buffer.byteLength(text.slice(0, offset)));
      references.push({ spelling, span, reference: builtin ?? links[0] });
      if (!builtin) placed.add(spelling);
    }
  } finally {
    scanner.setText("");
    scanner.clearCommentDirectives();
  }
  for (const [spelling, links] of candidates) {
    if (placed.has(spelling)) continue;
    for (const reference of links) references.push({ spelling, reference });
  }
  return { text, references };
}

// Build an excerpt from compiler-rendered types and offset their occurrences as
// they are appended. Keep links without spans when a name cannot be positioned.
function typeExcerpt(parts) {
  let text = "";
  const references = [];
  for (const part of parts) {
    if (typeof part === "string") {
      text += part;
      continue;
    }
    const start = Buffer.byteLength(text);
    text += part.text;
    for (const link of part.references) {
      references.push({ ...link, span: link.span?.map(offset => offset + start) });
    }
  }
  return { text, references };
}

module.exports = { semanticType, typeExcerpt, typeFormat };
