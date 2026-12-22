let bindings = new WeakMap();

function resolveNode(node) {
  return node?.resolve ? node.resolve() : node;
}

function symbolDeclarations(symbol) {
  if (!symbol) return [];
  if (!bindings.has(symbol)) {
    bindings.set(symbol, symbol.declarations?.map(resolveNode).filter(Boolean) ?? []);
  }
  return bindings.get(symbol);
}

function signatureDeclaration(signature) {
  return signature.getDeclaration?.() ?? resolveNode(signature.declaration);
}

function stableMemberName(name, declaration) {
  const computed = /^__@(.+)@\d+$/.exec(name);
  return computed ? resolveNode(declaration)?.name?.getText() ?? `[${computed[1]}]` : name;
}

module.exports = { resolveNode, symbolDeclarations, signatureDeclaration, stableMemberName, reset: () => { bindings = new WeakMap(); } };
