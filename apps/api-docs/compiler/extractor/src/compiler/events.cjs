const { typeExcerpt } = require("./semantic-types.cjs");
const { resolveNode, symbolDeclarations } = require("./bindings.cjs");

function baseEventMap(ts, checker, node) {
  const parents = node.heritageClauses?.find(clause => clause.token === ts.SyntaxKind.ExtendsKeyword);
  const base = parents?.types[0];
  if (!base) return undefined;
  const name = ts.isPropertyAccessExpression(base.expression) ? base.expression.name : base.expression;
  let symbol = checker.getSymbolAtLocation(name);
  if (symbol?.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
  if (!symbol || !["EventEmitter", "AsyncEventEmitter"].includes(symbol.name)) return undefined;
  return base.typeArguments?.[0];
}

// Some emitters provide their map through an instance listener overload:
// on<K extends keyof Events>(event: K, listener: (...args: Events[K]) => void).
function listenerEventMap(ts, checker, node) {
  for (const member of node.members) {
    if (!ts.isMethodDeclaration(member) || !ts.isIdentifier(member.name)
        || !["on", "addListener", "once"].includes(member.name.text)
        || member.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.StaticKeyword)) continue;
    const [event, listener] = member.parameters;
    if (!event?.type || !listener?.type || !ts.isFunctionTypeNode(listener.type)) continue;
    const [args] = listener.type.parameters;
    if (!args?.dotDotDotToken || !args.type || !ts.isIndexedAccessTypeNode(args.type)) continue;
    const key = checker.getTypeAtLocation(event.type);
    const generic = member.typeParameters?.find(parameter => checker.getTypeAtLocation(parameter) === key);
    const constraint = generic?.constraint;
    if (!constraint || !ts.isTypeOperatorNode(constraint) || constraint.operator !== ts.SyntaxKind.KeyOfKeyword) continue;
    if (checker.getTypeAtLocation(args.type.indexType) === key
        && checker.getTypeAtLocation(args.type.objectType) === checker.getTypeAtLocation(constraint.type)) {
      return args.type.objectType;
    }
  }
}

// Tuple-valued event map entries describe the listener arguments.
function emitterEvents(ts, checker, node, referenceTo, expression) {
  if (!ts.isClassDeclaration(node)) return [];
  const map = baseEventMap(ts, checker, node) ?? listenerEventMap(ts, checker, node);
  if (!map) return [];
  const properties = checker.getPropertiesOfType(checker.getTypeAtLocation(map));
  checker.prepareTypes?.(properties, node);
  return properties.flatMap(property => {
    const declaration = resolveNode(property.valueDeclaration) ?? symbolDeclarations(property)[0];
    const tuple = checker.getTypeOfSymbolAtLocation(property, node);
    if (!checker.isTupleType(tuple)) return [];
    const parameter_types = checker.getTypeArguments(tuple).map(expression);
    const shape = tuple.getTarget?.() ?? tuple.target;
    const parameters = parameter_types.map((type, index) => {
      const element = resolveNode(shape.labeledElementDeclarations?.[index]);
      const flag = shape.elementFlags[index];
      const variadic = Boolean(flag & ts.ElementFlags.Variable);
      const value = flag & ts.ElementFlags.Rest ? typeExcerpt(["Array<", type, ">"]) : type;
      parameter_types[index] = value;
      return {
        name: element?.name?.getText() ?? `arg${index + 1}`,
        type_text: value.text,
        optional: Boolean(flag & ts.ElementFlags.Optional),
        variadic,
      };
    });
    return [{
      name: property.name, target: declaration && referenceTo(declaration, property), parameters, parameter_types,
    }];
  });
}

module.exports = { emitterEvents };
