const { declarationKind } = require("./declarations.cjs");
const { symbolDeclarations } = require("./bindings.cjs");

const mergeable = new Set(["enum", "interface", "namespace"]);

function referenceDeclarations(ts, declarations, collectPart) {
  if (declarations.length < 2) return declarations;
  const seen = new Set();
  return declarations.filter(node => {
    const kind = declarationKind(ts, node);
    if (!mergeable.has(kind)) return true;
    if (seen.has(kind)) {
      collectPart(node);
      return false;
    }
    seen.add(kind);
    return true;
  });
}

function connectMergedDeclarations(ts, binding, byNode, nodes) {
  // Avoid resolving native handles for bindings with no possible merge.
  if (!(binding.declarations?.length > 1)) return;
  const groups = new Map();
  for (const declaration of symbolDeclarations(binding)) {
    const kind = declarationKind(ts, declaration);
    const index = byNode.get(declaration);
    if (!mergeable.has(kind) || index === undefined) continue;
    const group = groups.get(kind);
    if (group) group.push(index);
    else groups.set(kind, [index]);
  }
  for (const [primary, ...parts] of groups.values()) {
    if (!parts.length) continue;
    nodes[primary].merged_with = parts;
    for (const part of parts) nodes[part].merged_with = [primary];
  }
}

module.exports = { referenceDeclarations, connectMergedDeclarations };
