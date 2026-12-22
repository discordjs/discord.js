const { resolveNode } = require("./bindings.cjs");

function rootExports(ts, checker, file, callbacks) {
  const { declarations, collect, exportLocal, external, exportExternal, exportNamespace, ownsDeclaration } = callbacks;
  const root = file && checker.getSymbolAtLocation(file);
  if (!root) return;

  const exportAssignment = file.statements.find(node => ts.isExportAssignment(node));
  if (exportAssignment?.isExportEquals) {
    const symbol = checker.getSymbolAtLocation(exportAssignment.expression);
    for (const node of declarations(symbol)) {
      const index = collect(node);
      if (index !== undefined) exportLocal(index, ["export="], false);
    }
    return;
  }

  const stars = file.statements.filter(node => ts.isExportDeclaration(node) && !node.exportClause && node.moduleSpecifier);
  const hasTypeStar = stars.some(node => node.isTypeOnly);
  const hasExternalStar = stars.some(node => !node.moduleSpecifier.text?.startsWith("."));
  // The compiler already flattened wildcard exports. Only materialize the
  // originating module's table when its identity or type-only flag matters.
  const tables = new Map();
  function starOrigin(symbol, aliased) {
    for (const node of stars) {
      let exports = tables.get(node);
      if (!exports) {
        const imported = checker.getSymbolAtLocation(node.moduleSpecifier);
        exports = new Set(imported ? checker.getExportsOfModule(imported) : []);
        tables.set(node, exports);
      }
      if (exports.has(symbol) || exports.has(aliased)) {
        return { node, specifier: node.moduleSpecifier.text, typeOnly: node.isTypeOnly };
      }
    }
  }

  function moduleExports(moduleSymbol) {
    const symbols = checker.getExportsOfModule(moduleSymbol);
    checker.prepareAliases?.(symbols.filter(symbol => symbol.flags & ts.SymbolFlags.Alias));
    return symbols;
  }

  for (const symbol of moduleExports(root)) {
    const first = symbol.declarations?.[0];
    const alias = first && (ts.isNamespaceExport(first) || ts.isExportSpecifier(first))
      ? resolveNode(first)
      : undefined;
    const aliased = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
    const declaredHere = alias?.getSourceFile().fileName === file.fileName;
    if (alias && ts.isNamespaceExport(alias)) {
      const star = hasExternalStar && !declaredHere ? starOrigin(symbol, aliased) : undefined;
      const specifier = alias.parent.moduleSpecifier;
      const moduleSymbol = checker.getSymbolAtLocation(specifier);
      if (moduleSymbol) {
        const origin = moduleSymbol.declarations?.[0];
        if (!declaredHere && star && !star.specifier.startsWith(".") && origin) {
          const reference = external(origin, moduleSymbol, star.specifier);
          if (reference && namesPackage(star.specifier, reference.package.name)) {
            const typeOnly = star.typeOnly || alias.parent.isTypeOnly;
            if (ownsDeclaration(origin)) {
              exportNamespace(symbol.name, star.node, namespaceMembers(moduleSymbol), typeOnly);
            } else {
              reference.path = [symbol.name];
              exportExternal([symbol.name], reference, { specifier: star.specifier, member: symbol.name }, typeOnly);
            }
            continue;
          }
        }
        if (specifier.text.startsWith(".")) {
          exportNamespace(symbol.name, alias, namespaceMembers(moduleSymbol), alias.parent.isTypeOnly);
        } else {
          const reference = origin && external(origin, moduleSymbol, specifier.text);
          if (reference) exportExternal([symbol.name], reference, { specifier: specifier.text, member: "*" }, alias.parent.isTypeOnly);
        }
      }
      continue;
    }
    const named = alias && ts.isExportSpecifier(alias) ? alias : undefined;
    const candidates = exportAssignment && symbol.name === "default"
      ? declarations(checker.getSymbolAtLocation(exportAssignment.expression))
      : declarations(symbol);
    const typeOnly = Boolean(named?.isTypeOnly || named?.parent.parent.isTypeOnly
      || hasTypeStar && starOrigin(symbol, aliased)?.typeOnly);
    for (const node of candidates) {
      if (ts.isSourceFile(node)) {
        const namespaceDeclaration = declaredHere && named ? named.parent.parent : starOrigin(symbol, aliased)?.node;
        if (namespaceDeclaration && ownsDeclaration(node)) {
          exportNamespace(symbol.name, namespaceDeclaration, namespaceMembers(aliased), typeOnly);
          continue;
        }
      }
      const index = collect(node);
      if (index !== undefined) {
        exportLocal(index, [symbol.name], typeOnly);
        continue;
      }
      const declared = declaredHere ? named?.parent.parent.moduleSpecifier?.text : undefined;
      const specifier = declared ?? starOrigin(symbol, aliased)?.specifier;
      const member = declared ? (named.propertyName ?? named.name).text : symbol.name;
      const reference = external(node, aliased, specifier);
      if (reference) {
        if (specifier && namesPackage(specifier, reference.package.name)) reference.path = [member];
        exportExternal([symbol.name], reference, specifier ? { specifier, member } : undefined, typeOnly);
      }
    }
  }

  function namespaceMembers(moduleSymbol) {
    const members = [];
    for (const item of moduleExports(moduleSymbol)) {
      const resolved = item.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(item) : item;
      for (const declaration of declarations(item)) {
        const index = collect(declaration);
        if (index === undefined) continue;
        members.push({
          name: item.name,
          local: index,
          is_type: Boolean(resolved.flags & ts.SymbolFlags.Type),
          is_value: Boolean(resolved.flags & ts.SymbolFlags.Value),
          is_namespace: Boolean(resolved.flags & ts.SymbolFlags.Namespace),
          generic_names: declaration.typeParameters?.map(parameter => parameter.name.text) ?? [],
        });
      }
    }
    return members;
  }
}

function namesPackage(specifier, name) {
  return specifier === name || specifier.startsWith(name + "/");
}

module.exports = { rootExports };
