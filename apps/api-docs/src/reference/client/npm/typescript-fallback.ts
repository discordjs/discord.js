import ts from "typescript";
import type { Package, PackageId, Symbol } from "@graindoc/model";

function kindOf(node: ts.Declaration) {
  if (ts.isFunctionDeclaration(node)) return "function";
  if (ts.isMethodDeclaration(node) || ts.isMethodSignature(node)) return "method";
  if (ts.isPropertyDeclaration(node) || ts.isPropertySignature(node)) return "property";
  if (ts.isInterfaceDeclaration(node)) return "interface";
  if (ts.isTypeAliasDeclaration(node)) return "type-alias";
  if (ts.isClassDeclaration(node)) return "class";
  if (ts.isModuleDeclaration(node)) return "namespace";
  if (ts.isEnumDeclaration(node)) return "enum";
  if (ts.isEnumMember(node)) return "enum-member";
  return "variable";
}

// The native WASI stack can run out on heavily recursive declaration trees.
// Preserve authored signatures and public routes using TypeScript's own reader.
// There is no filesystem, module execution or access to the user's project.
export function fallback(id: PackageId, entry: string, files: Record<string, string>): Package {
  const options: ts.CompilerOptions = {
    noLib: true,
    types: [],
    target: ts.ScriptTarget.Latest,
    moduleResolution: ts.ModuleResolutionKind.Node10,
  };
  const readFile = (file: string) => files[file.replace(/^\//, "")];
  const program = ts.createProgram(["/" + entry], options, {
    readFile,
    fileExists: (file) => typeof readFile(file) === "string",
    getSourceFile(file, level) {
      const text = readFile(file);
      return typeof text === "string" ? ts.createSourceFile(file, text, level, true) : undefined;
    },
    getCurrentDirectory: () => "/",
    getDefaultLibFileName: () => "",
    getNewLine: () => "\n",
    useCaseSensitiveFileNames: () => true,
    getCanonicalFileName: (file) => file,
    writeFile: () => {},
  });
  const source = program.getSourceFile("/" + entry)!;
  const checker = program.getTypeChecker();
  const result: Package = { id, language: "typescript", symbols: [], exports: [] };
  const module = checker.getSymbolAtLocation(source);
  if (!module) return result;
  const exports = checker.getExportsOfModule(module);
  const assignment = source.statements.find(ts.isExportAssignment);
  if (assignment?.isExportEquals)
    exports.push(...checker.getTypeAtLocation(assignment.expression).getProperties());
  function collect(item: ts.Symbol, parent?: Symbol) {
    const name = item.name;
    const target = item.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(item) : item;
    const nodes = target.declarations ?? [];
    for (const [i, node] of nodes.entries()) {
      if (ts.getCombinedModifierFlags(node) & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected))
        continue;
      const kind = kindOf(node);
      const path = [...(parent?.path ?? []), name];
      const key =
        "npm:" +
        id.name +
        "@" +
        id.version +
        "#" +
        path.map(encodeURIComponent).join("/") +
        ":" +
        kind +
        ":" +
        i;
      const summary = ts.displayPartsToString(target.getDocumentationComment(checker));
      let text = node.getText();
      if (ts.isClassDeclaration(node) || ts.isInterfaceDeclaration(node) || ts.isEnumDeclaration(node))
        text = text.slice(0, node.members.pos - node.getStart() - 1).trimEnd();
      if (ts.isModuleDeclaration(node) && node.body)
        text = text.slice(0, node.body.pos - node.getStart()).trimEnd();
      const symbol: Symbol = {
        id: key,
        kind,
        name,
        path,
        parent: parent?.id,
        visibility: "public",
        release: "public",
        overload: nodes.length > 1 ? i + 1 : undefined,
        signature: { text },
        documentation: {
          summary,
          markdown: summary,
          content: summary ? [{ kind: "paragraph", children: [{ kind: "text", text: summary }] }] : [],
        },
      };
      result.symbols.push(symbol);
      result.exports.push({ path, target: { target: key } });
      if (!parent && i === 0 && (kind === "class" || kind === "interface" || kind === "enum")) {
        for (const member of target.members?.values() ?? []) collect(member, symbol);
      }
    }
  }
  for (const item of new Set(exports)) collect(item);
  return result;
}
