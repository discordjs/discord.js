const profile = require("./profile.cjs");
// Record JS-side config/source-map reads as well as the compiler's source set.
const fs = require("node:fs");
const observed = new Set();
const originalRead = fs.readFileSync;
fs.readFileSync = function(filename, ...args) {
  if (typeof filename === "string") observed.add(require("node:path").resolve(filename));
  return originalRead.call(this, filename, ...args);
};
const path = require("node:path");
const { openCompiler, openProgram, packageManifest, resolveHostedEntry } = require("./program.cjs");
const { rootExports } = require("./entry.cjs");
const { docConfig } = require("./doc-config.cjs");
const { sourceReader, spanIn } = require("./source.cjs");
const { builtinTypeReferences, lexicalTypeParameter, signatureTypes } = require("./signature-types.cjs");
const { referenceDeclarations, connectMergedDeclarations } = require("./merges.cjs");
const { declarationTemplate } = require("./rollup.cjs");
const { emitterEvents } = require("./events.cjs");
const { inheritedMembers } = require("./inherited.cjs");
const { semanticType, typeFormat } = require("./semantic-types.cjs");
const { writeOutput, writeRecords } = require("./output.cjs");
const { captureProse, matchProse } = require("./prose-edits.cjs");
const { declarationKind, docs, packageDocs, signatures, visibility } = require("./declarations.cjs");
const { resolveNode, stableMemberName, symbolDeclarations } = require("./bindings.cjs");

if (require.main === module) {
  const args = JSON.parse(fs.readFileSync(0, "utf8"));
  const startup = profile.phase("ts.compiler_startup");
  const ts = openCompiler(args[1], args[3] || undefined);
  startup();
  try { extract(args, ts, false); }
  finally { ts.native?.close(); profile.finish(); }
}

function extract(args, ts, retained = true, prose) {
  // Everything derived from compiler handles belongs to this request only.
  require("./bindings.cjs").reset();
  const [localEntry, manifest, config, , bundleJson, hostedJson, additionalJson, primaryJson, rollup] = args;
  const hosted = JSON.parse(hostedJson ?? "null");
  const bundled = JSON.parse(bundleJson ?? "[]");
  const additional = JSON.parse(additionalJson ?? "[]");
  if (retained) observed.clear();
  const location = hosted ? resolveHostedEntry(ts, hosted, manifest, additional) : { entry: localEntry, root: path.dirname(manifest) };
  if (!location) {
    process.exitCode = 42;
    return;
  }
  const { entry, root } = location;
  const primary = location.primary ?? JSON.parse(primaryJson ?? "null") ?? undefined;
  const programTiming = profile.phase("ts.program_and_diagnostics");
  const { program, diagnostics } = openProgram(ts, entry, config || undefined, Boolean(hosted), additional.map(route => route.file));
  programTiming();
  ts.native?.profile("program");
  const file = program.getSourceFile(entry);
  const source = sourceReader(ts, program, root);
  const diagnosticOutput = () => diagnostics.map(diagnostic => ({
    code: `ts${diagnostic.code}`,
    severity: diagnostic.category === ts.DiagnosticCategory.Error ? "error" : "warning",
    message: ts.flattenDiagnosticMessageText(diagnostic.messageText ?? diagnostic.message, "\n"),
    source: diagnostic.file && diagnostic.start !== undefined
      ? source.span(diagnostic.file, diagnostic.start, diagnostic.start + (diagnostic.length ?? 0))
      : undefined,
  }));
  if (prose?.previous && file?.fileName === entry) {
    const verify = profile.phase("ts.prose_proof");
    const edits = matchProse(prose.previous, file, program.getSourceFileNames());
    // Pair the compiler's bytes with the filesystem observation carried into
    // the session stamp. Do not combine a snapshot and a later disk version.
    const verified = edits && fs.readFileSync(entry, "utf8") === file.text;
    verify();
    if (verified) {
      const patch = { documentation_edits: edits, diagnostics: diagnosticOutput() };
      ts.native.releaseProgram();
      profile.count("ts.prose_edits", edits.length);
      return patch;
    }
  }
  const traversal = profile.phase("ts.traversal");
  const checker = profile.wrap(program.getTypeChecker());
  const packageDocumentation = packageDocs(ts, file);
  const nodes = [];
  const byNode = new Map();
  const namespaceExports = new Map();
  const exportsFound = [];
  const packages = new Map();
  const referenceGroups = new Map();
  const fallbackFiles = new Map();
  const builtins = builtinTypeReferences(ts);
  const typeScanner = ts.createScanner(ts.ScriptTarget.Latest, true, ts.LanguageVariant.Standard, "");

  const children = node => {
    const generic = node.typeParameters ?? [];
    if (node.members) return [...generic, ...node.members];
    if (ts.isTypeAliasDeclaration(node) && ts.isTypeLiteralNode(node.type)) return [...generic, ...node.type.members];
    if (ts.isModuleDeclaration(node)) {
      const symbol = node.symbol ?? checker.getSymbolAtLocation(node.name);
      if (symbol) return checker.getExportsOfModule(symbol).flatMap(symbol => declarations(symbol));
    }
    return generic;
  };

  function declarations(symbol) {
    if (!symbol) return [];
    if (symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
    // Only declarations owned by the package or a bundled dependency need
    // their AST materialized. The native handles already carry remote paths and kinds.
    return (symbol.declarations ?? []).map(declaration => {
      const origin = originFor(declarationFile(declaration));
      return owns(origin) ? resolveNode(declaration) : declaration;
    }).filter(Boolean);
  }

  function declarationFile(node) {
    if (node.getSourceFile) return node.getSourceFile();
    const fileName = program.fileNameForPath?.(node.path);
    if (!fileName) return resolveNode(node)?.getSourceFile() ?? { fileName: node.path, path: node.path };
    return { fileName, path: node.path };
  }

  function owns(origin) {
    return origin && (origin.root === root || bundled.some(pattern => pattern === origin.name
      || pattern.endsWith("/*") && origin.name.startsWith(pattern.slice(0, -1))));
  }

  function originFor(file) {
    return packageForDirectory(path.dirname(file.fileName));
  }

  function packageForDirectory(directory) {
    if (!packages.has(directory)) packages.set(directory, packageManifest(directory, hosted ? undefined : root, manifest));
    return packages.get(directory);
  }

  function external(node, symbol, specifier, exposedPath) {
    const file = declarationFile(node);
    if (program.isSourceFileDefaultLibrary(file)) {
      const library = path.basename(file.fileName).match(/^(lib\.([a-z0-9.]+\.d\.ts))$/);
      if (!library) return undefined;
      return {
        package: { ecosystem: "npm", name: "typescript", version: ts.version },
        path: [stableMemberName(symbol.name, node)],
        kind: declarationKind(ts, node),
        absolute: true,
        url: ts.native?.libraryUrl(library[1])
          ?? `https://github.com/microsoft/TypeScript/blob/v${encodeURIComponent(ts.version)}/src/lib/${library[2]}`,
      };
    }
    const origin = originFor(file);
    if (!origin || origin.root === root) return undefined;
    const qualified = checker.getFullyQualifiedName(symbol).replace(/^"[^"]+"\./, "").split(".");
    qualified[qualified.length - 1] = stableMemberName(qualified.at(-1), node);
    const subpath = specifier?.startsWith(origin.name + "/") ? specifier.slice(origin.name.length) : undefined;
    return {
      package: { ecosystem: "npm", name: origin.name, version: origin.version },
      path: ts.isSourceFile(node) ? [] : exposedPath ?? qualified,
      entry_point: subpath ? { path: "." + subpath } : undefined,
      absolute: true,
    };
  }

  function referenceTo(node, symbol, specifier, exposedPath) {
    const target = collect(node);
    return target === undefined ? external(node, symbol, specifier, exposedPath) : { local: target };
  }

  function fallbackInterface(part) {
    const file = part.parent;
    if (!file?.isDeclarationFile || !ts.isSourceFile(file)) return false;
    if (!fallbackFiles.has(file)) {
      // A real augmentation may add members via an extends clause. Only skip
      // files made entirely of empty interfaces extending one another.
      const names = new Set(file.statements.map(node => node.name?.text));
      fallbackFiles.set(file, file.statements.every(node =>
        ts.isInterfaceDeclaration(node) && !node.members.length && !node.typeParameters?.length
        && !node.modifiers?.length && !node.jsDoc?.length
        && !node.heritageClauses?.some(clause => clause.types.some(base =>
          !names.has(base.getText())))));
    }
    return fallbackFiles.get(file);
  }

  function referenceCandidates(symbol) {
    if (!referenceGroups.has(symbol)) {
      const parts = [];
      const primary = referenceDeclarations(ts, declarations(symbol), part => parts.push(part));
      referenceGroups.set(symbol, primary);
      // A library can declare empty global interfaces for environments where
      // lib.dom is absent. When the compiler resolves the name to a standard
      // library interface, these stubs have no package members to document.
      // Walking each one would specialize the entire DOM hierarchy repeatedly.
      const standard = parts.length && primary.some(part => ts.isInterfaceDeclaration(part)
        && program.isSourceFileDefaultLibrary(declarationFile(part)));
      for (const part of parts) {
        if (standard && fallbackInterface(part)) {
          profile.count("ts.library_fallbacks");
          continue;
        }
        collect(part);
      }
    }
    return referenceGroups.get(symbol);
  }

  function importedName(symbol) {
    if (!(symbol?.flags & ts.SymbolFlags.Alias)) return [];
    for (const alias of symbolDeclarations(symbol)) {
      if (ts.isImportSpecifier(alias)) {
        const statement = alias.parent.parent.parent;
        if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)) {
          return [statement.moduleSpecifier.text, [(alias.propertyName ?? alias.name).text]];
        }
      }
      if (ts.isImportClause(alias) && ts.isStringLiteral(alias.parent.moduleSpecifier)) {
        return [alias.parent.moduleSpecifier.text, ["default"]];
      }
    }
    return [];
  }

  function importedNamespace(node) {
    const members = [];
    let root = node;
    while (ts.isQualifiedName(root) || ts.isPropertyAccessExpression(root)) {
      const qualified = ts.isQualifiedName(root);
      members.unshift((qualified ? root.right : root.name).text);
      root = qualified ? root.left : root.expression;
    }
    if (!members.length) return [];
    const namespace = symbolDeclarations(checker.getSymbolAtLocation(root)).find(ts.isNamespaceImport);
    const specifier = namespace?.parent.parent.moduleSpecifier;
    return specifier && ts.isStringLiteral(specifier) ? [specifier.text, members] : [];
  }

  function collect(node, parent) {
    if (node.resolve) return undefined;
    if (byNode.has(node)) {
      const index = byNode.get(node);
      if (parent !== undefined && nodes[index].parent === undefined) {
        // Namespace re-exports must not introduce a lexical parent cycle.
        for (let owner = parent; owner !== undefined; owner = nodes[owner].parent) {
          if (owner === index) return undefined;
        }
        nodes[index].parent = parent;
      }
      return index;
    }
    const kind = declarationKind(ts, node);
    if (kind === "type-parameter" && parent === undefined) {
      parent = byNode.get(node.parent);
      if (parent === undefined) return undefined;
    }
    if (!kind) return undefined;
    const file = node.getSourceFile();
    const origin = originFor(file);
    let location;
    if (origin?.root === root) {
      location = source.span(file, node.getStart(), node.getEnd());
    } else if (owns(origin)) {
      const relative = path.relative(origin.root, file.fileName).split(path.sep).join("/");
      location = spanIn(`dependencies/${origin.name}/${relative}`, file, node.getStart(), node.getEnd());
    }
    if (!kind || !location) return undefined;
    checker.prepareFile?.(file, rollup === "true");

    const name = node.name ? node.name.getText().replace(/^["']|["']$/g, "") : kind;
    const index = nodes.length;
    const markdown = docs(ts, node);
    const record = {
      name, kind, parent, source: location,
      visibility: visibility(ts, node),
      is_static: ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Static ? true : undefined,
      signature: signatures(ts, node),
      markdown: markdown === packageDocumentation && node.getSourceFile() === file ? "" : markdown,
      references: undefined,
      children: undefined,
    };
    byNode.set(node, index);
    nodes.push(record);

    function referencesOf(child, includeSelf = false) {
      const key = ts.isQualifiedName(child) ? child.right : ts.isPropertyAccessExpression(child) ? child.name : child;
      let symbol = checker.getSymbolAtLocation(key);
      const imported = importedNamespace(child);
      const [specifier, exposedPath] = imported.length ? imported : importedName(symbol);
      if (symbol?.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
      if (!symbol) return [];
      const candidates = referenceCandidates(symbol);
      const binding = lexicalTypeParameter(ts, candidates, key);
      return (binding ? [binding] : candidates).flatMap(declaration => {
        if (declaration === node && !includeSelf) return [];
        const reference = referenceTo(declaration, symbol, specifier, exposedPath);
        return reference ? [reference] : [];
      });
    }

    const referenced = new Map();
    function visit(child) {
      if (child !== node && declarationKind(ts, child)) return;
      if ((ts.isIdentifier(child) || ts.isQualifiedName(child) || ts.isPropertyAccessExpression(child))
        && child !== node.name && child.parent?.name !== child) {
        for (const reference of referencesOf(child)) referenced.set(reference.local ?? JSON.stringify(reference), reference);
      }
      ts.forEachChild(child, visit);
    }

    // Register lexical ownership before looking up references between members.
    const members = children(node);
    if (members.length) record.children = members.map(child => collect(child, index)).filter(index => index !== undefined);
    ts.forEachChild(node, visit);
    record.references = [...referenced.values()];
    record.signature_types = signatureTypes(ts, node, record.signature.text,
      child => referencesOf(child, true), parameter => byNode.get(parameter), builtins);
    // Only classes and derived interfaces need semantic member rendering.
    if (!ts.isClassDeclaration(node) && !(ts.isInterfaceDeclaration(node) && node.heritageClauses?.length)) return index;
    // One declaration can reuse the same instantiated type across many inherited
    // members. Rendering and reference discovery are stable within this scope.
    const expressions = new Map();
    const strings = new Map();
    const expression = type => {
      if (!expressions.has(type)) expressions.set(type, semanticType(ts, checker, type, node, symbol =>
        referenceCandidates(symbol).flatMap(target => referenceTo(target, symbol) ?? []), builtins, typeScanner, strings.get(type)));
      strings.delete(type);
      return expressions.get(type);
    };
    if (checker.typeStrings) expression.prepare = types => {
      const missing = types.filter(type => !expressions.has(type) && !strings.has(type));
      for (const [type, text] of checker.typeStrings(missing, node, typeFormat(ts))) strings.set(type, text);
    };
    if (ts.isClassDeclaration(node)) record.events = emitterEvents(ts, checker, node, referenceTo, expression);
    const propertyTypes = [];
    record.inherited_members = inheritedMembers(ts, checker, node, referenceTo, expression, propertyTypes);
    if (propertyTypes.length) record.inherited_property_types = propertyTypes;
    return index;
  }

  // Send only route roots. Rust expands the shared children for each alias.
  function exportLocal(index, exposedPath, typeOnly, entryIndex) {
    const record = nodes[index];
    if (record.visibility === "private" || record.kind === "type-parameter") return;
    exportsFound.push({ path: exposedPath, reference: { local: index }, type_only: typeOnly, entry_index: entryIndex });
  }

  function collectExports(file, entryIndex) {
    if (file) checker.prepareFile?.(file, rollup === "true");
    rootExports(ts, checker, file, {
    collect, declarations, external,
      ownsDeclaration: node => owns(originFor(declarationFile(node))),
      exportLocal: (index, exposedPath, typeOnly) => exportLocal(index, exposedPath, typeOnly, entryIndex),
      exportExternal: (path, reference, binding, typeOnly) => exportsFound.push({
        path, reference, binding, type_only: Boolean(typeOnly), entry_index: entryIndex,
      }),
      exportNamespace: (name, alias, members, typeOnly) => {
        // Multiple entry points can re-export one namespace declaration. A
        // single export statement can also introduce several distinct names.
        const file = alias.getSourceFile();
        const start = alias.getStart();
        const key = JSON.stringify([file.fileName, start, name]);
        let index = namespaceExports.get(key);
        if (index === undefined) {
          const location = source.span(file, start, alias.getEnd());
          if (!location) return;
          index = nodes.length;
          namespaceExports.set(key, index);
          nodes.push({
            name, kind: "namespace", source: location, visibility: "public",
            markdown: docs(ts, ts.isExportDeclaration(alias) ? alias : alias.parent),
            signature: { text: `namespace ${name}` }, references: [], children: [],
          });
        }
        exportsFound.push({
          path: [name], reference: { local: index }, type_only: Boolean(typeOnly), namespace: members, entry_index: entryIndex,
        });
        for (const member of members) exportLocal(member.local, [name, member.name], typeOnly, entryIndex);
      },
    });
  }
  if (additional.length >= 16 && checker.prepareEntries) {
    const entries = [...new Set(additional.map(route => route.file))];
    for (let start = 0; start < entries.length; start += 64) {
      const files = entries.slice(start, start + 64).map(path => program.getSourceFile(path))
        .filter(file => file?.isDeclarationFile);
      if (files.length) checker.prepareEntries(files, rollup === "true");
    }
  }
  collectExports(file, 0);
  for (let index = 0; index < additional.length; index++) {
    collectExports(program.getSourceFile(additional[index].file), index + 1);
  }

  const topUnits = new Map();
  for (const [node, index] of byNode) {
    if (checker.independentBinding?.(node)) {
      nodes[index].binding = index;
      continue;
    }
    const binding = node.name && checker.getSymbolAtLocation(node.name);
    if (binding && !topUnits.has(binding)) topUnits.set(binding, index);
    if (binding) nodes[index].binding = topUnits.get(binding);
    if (rollup === "true") {
      const template = declarationTemplate(ts, checker, node, value => byNode.get(value));
      if (template) nodes[index].template = { ...template, unit: nodes[index].binding ?? index };
    }
  }

  for (const binding of topUnits.keys()) connectMergedDeclarations(ts, binding, byNode, nodes);

  traversal();
  ts.native?.profile("traversal");
  const inputsTiming = profile.phase("ts.input_discovery");
  const documentationConfig = hosted ? {} : docConfig(ts, root);
  const sourceFiles = program.getSourceFileNames?.() ?? program.getSourceFiles().map(file => file.fileName);
  if (prose && file?.fileName === entry && fs.readFileSync(entry, "utf8") === file.text) {
    prose.captured = captureProse(file, byNode, nodes, sourceFiles);
  }
  const sourceRoots = sourceFiles.map(file => {
    const directory = path.dirname(file);
    return packageForDirectory(directory)?.root ?? directory;
  });
  const inputPaths = new Set([root, ts.grainCompilerRoot, ...sourceRoots, ...observed].filter(Boolean));
  // Config inheritance may be read inside the native compiler process.
  function configInputs(file, active = new Set()) {
    if (!file || active.has(file)) return;
    active.add(file); inputPaths.add(file);
    const parsed = ts.parseConfigFileTextToJson(file, fs.readFileSync(file, "utf8")).config;
    for (const parent of [parsed?.extends ?? []].flat()) {
      let target;
      if (parent.startsWith(".") || path.isAbsolute(parent)) {
        target = path.resolve(path.dirname(file), parent);
        if (!fs.existsSync(target) && fs.existsSync(target + ".json")) target += ".json";
      } else { target = require("node:module").createRequire(file).resolve(parent); }
      configInputs(target, active);
    }
  }
  let inputDiscoveryError;
  try { configInputs(config || ts.findConfigFile(path.dirname(entry), ts.sys.fileExists)); }
  catch { inputDiscoveryError = "TypeScript configuration input discovery incomplete"; }
  inputsTiming();
  const serialize = profile.phase(retained ? "ts.materialize_output" : "ts.serialize");
  const output = {
    input_discovery_error: inputDiscoveryError,
    input_paths: [...inputPaths].filter(file => !file.startsWith(__dirname + path.sep)).sort(),
    nodes,
    package_documentation: packageDocumentation,
    doc_config: documentationConfig,
    exports: exportsFound,
    entry_points: [primary, ...additional.map(({ file, ...route }) => route)],
    diagnostics: diagnosticOutput(),
  };
  // Materialize diagnostics/source spans before releasing compiler state. The
  // remaining envelope contains plain data and needs no live Go process while
  // the parent drains it (including when stdout applies backpressure).
  if (retained) {
    ts.native?.releaseProgram();
    require("./bindings.cjs").reset();
  } else {
    ts.native?.close();
    if (process.argv[2] === "--records") writeRecords(output);
    else writeOutput(output);
  }
  serialize();
  return output;
}

module.exports = { extract, openCompiler };
