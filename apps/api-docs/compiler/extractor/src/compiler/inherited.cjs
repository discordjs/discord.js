const { parameterDefault, visibility } = require("./declarations.cjs");
const { resolveNode, signatureDeclaration, stableMemberName, symbolDeclarations } = require("./bindings.cjs");
const { typeExcerpt, typeFormat } = require("./semantic-types.cjs");

function inheritedProperties(ts, checker, node) {
  const type = checker.getTypeAtLocation(node);
  const owner = node.name && checker.getSymbolAtLocation(node.name);
  return checker.getPropertiesOfType(type).flatMap(member => {
    const declarations = symbolDeclarations(member);
    if (declarations.some(declaration => declaration.parent === node
      || owner && declaration.parent.name && checker.getSymbolAtLocation(declaration.parent.name) === owner)) return [];
    const visible = declarations.filter(declaration => visibility(ts, declaration) !== "private");
    if (!visible.length) return [];
    return [{ member, visible }];
  });
}

function inheritedMembers(ts, checker, node, referenceTo, expression, propertyTypes) {
  if (!ts.isClassDeclaration(node) && !ts.isInterfaceDeclaration(node)) return [];
  if (!node.heritageClauses?.some(clause => clause.token === ts.SyntaxKind.ExtendsKeyword)) return [];
  const members = checker.inheritedProperties
    ? checker.inheritedProperties(node, owner => inheritedProperties(ts, checker, owner), typeFormat(ts))
    : inheritedProperties(ts, checker, node);
  checker.prepareTypes?.(members.map(({ member }) => member), node);
  // A base can contribute hundreds of properties of the same instantiated
  // type. Share only within this owner, where spelling and bindings agree.
  const typeIds = new Map();
  const result = [];
  // Bound temporary query plans and consume each window before preparing the
  // next one. Reference discovery retains its original declaration order.
  for (let start = 0; start < members.length; start += 64) {
    const batch = members.slice(start, start + 64);
    const types = batch.map(({ member }) => checker.getTypeOfSymbolAtLocation(member, node));
    const isMethod = batch.map(({ visible }) => visible.some(declaration => ts.isMethodDeclaration(declaration) || ts.isMethodSignature(declaration)));
    checker.prepareSignatures?.(types.filter((_, index) => isMethod[index]), ts.SignatureKind.Call);
    const methods = types.map((type, index) => {
      if (!isMethod[index]) return undefined;
      const calls = checker.getSignaturesOfType(type, ts.SignatureKind.Call);
      return calls.length
        ? calls.filter(call => batch[index].visible.includes(signatureDeclaration(call))) : undefined;
    });
    const calls = methods.flatMap(calls => calls ?? []);
    const parameters = calls.flatMap(call => call.getParameters());
    checker.prepareTypes?.(parameters, node);
    checker.prepareReturns?.(calls);
    expression.prepare?.([
      ...types.filter((_, index) => !methods[index]),
      ...parameters.map(parameter => checker.getTypeOfSymbolAtLocation(parameter, node)),
      ...calls.map(call => checker.getReturnTypeOfSignature(call)),
    ]);
    const rendered = batch.flatMap(({ member, visible }, index) => {
      const memberType = types[index];
      const calls = methods[index];
      if (calls) {
        return calls.flatMap(call => {
          const declaration = signatureDeclaration(call);
          if (!visible.includes(declaration)) return [];
          const target = referenceTo(declaration, member);
          const name = stableMemberName(member.name, declaration);
          return target ? [{ method: { target, ...method(ts, checker, call, name, node, expression) } }] : [];
        });
      }
      const declaration = visible.find(ts.isGetAccessorDeclaration) ?? visible[0];
      const target = referenceTo(declaration, member);
      if (!target) return [];
      let id = typeIds.get(memberType);
      if (id === undefined) {
        id = propertyTypes.length;
        propertyTypes.push(expression(memberType));
        typeIds.set(memberType, id);
      }
      const name = stableMemberName(member.name, declaration);
      const prefix = name + (member.flags & ts.SymbolFlags.Optional ? "?: " : ": ");
      return [{ property: [target, prefix, id] }];
    });
    for (const member of rendered) result.push(member);
  }
  return result;
}

function method(ts, checker, call, name, scope, expression) {
  const bindings = call.getParameters();
  checker.prepareTypes?.(bindings, scope);
  const types = bindings.map(parameter => expression(checker.getTypeOfSymbolAtLocation(parameter, scope)));
  const parameters = bindings.map((parameter, index) => {
    const declaration = resolveNode(parameter.valueDeclaration) ?? signatureDeclaration(call)?.parameters?.[index];
    return {
      name: declaration?.name.getText() ?? parameter.name,
      type_text: types[index].text,
      optional: Boolean(parameter.flags & ts.SymbolFlags.Optional || declaration?.questionToken || declaration?.initializer),
      variadic: Boolean(declaration?.dotDotDotToken),
      default: declaration && parameterDefault(ts, declaration),
    };
  });
  const result = expression(checker.getReturnTypeOfSignature(call));
  const generics = (call.getTypeParameters?.() ?? call.typeParameters ?? []).map(parameter => {
    const name = checker.typeToString(parameter, scope, typeFormat(ts));
    const bound = parameter.getConstraint();
    const fallback = parameter.getDefault();
    const bounds = bound ? [expression(bound)] : [];
    const value = fallback && expression(fallback);
    const parts = [name, ...bounds.flatMap(bound => [" extends ", bound]), ...(value ? [" = ", value] : [])];
    return { name, declaration: typeExcerpt(parts).text, bounds, default: value, parts };
  });
  const parts = [name];
  if (generics.length) {
    parts.push("<");
    generics.forEach((generic, index) => parts.push(index ? ", " : "", ...generic.parts));
    parts.push(">");
  }
  parts.push("(");
  parameters.forEach((parameter, index) => {
    parts.push(index ? ", " : "", parameter.variadic ? "..." : "", parameter.name, parameter.optional ? "?: " : ": ", types[index]);
  });
  parts.push("): ", result);
  const excerpt = typeExcerpt(parts);
  return {
    signature: { text: excerpt.text, parameters, type_parameters: generics.map(generic => generic.declaration), result: result.text },
    signature_types: { excerpt, parameters: types, result, generics: generics.map(({ parts, ...generic }) => generic) },
  };
}

module.exports = { inheritedMembers };
