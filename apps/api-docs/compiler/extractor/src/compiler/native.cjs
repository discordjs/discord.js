const fs = require("node:fs");
const path = require("node:path");
const { resolveNode } = require("./bindings.cjs");
const profile = require("./profile.cjs");

function openNativeCompiler({ root, data }, inputs) {
  const externalRoots = new Set();
  const load = name => {
    const filename = path.resolve(root, data.exports[name]);
    if (inputs && !filename.startsWith(path.resolve(root) + path.sep)) {
      let directory = path.dirname(filename);
      while (!fs.existsSync(path.join(directory, 'package.json')) && path.dirname(directory) !== directory) directory = path.dirname(directory);
      // Custom compiler packages may forward their exports to another install.
      // ESM loading does not necessarily pass through Node's public fs methods.
      if (!externalRoots.has(directory)) { inputs.tree(directory); externalRoots.add(directory); }
    }
    return require(filename);
  };
  const apiModule = load("./sync");
  const ast = load("./ast");
  const api = new apiModule.API({ collectTiming: profile.enabled,
    ...(inputs ? { fs: inputs.callbacks(load("./fs").serverFS) } : {}),
  });
  let previousTiming = {};
  let activeProgram;
  let snapshot;
  let closed = false;
  function releaseProgram() {
    try {
      if (snapshot) snapshot.dispose();
      else activeProgram?.dispose();
    } finally { snapshot = undefined; activeProgram = undefined; }
  }
  const { SyntaxKind } = ast;
  return {
    ...apiModule,
    ...ast,
    SyntaxKind: { ...SyntaxKind, EndOfFileToken: SyntaxKind.EndOfFile },
    version: data.version,
    grainCompilerRoot: root,
    sys: { fileExists: fs.existsSync, readFile: readText },
    findConfigFile,
    parseConfigFileTextToJson: api.parseConfigFileTextToJson,
    flattenDiagnosticMessageText,
    forEachChild: (node, visit) => node.forEachChild(visit),
    canHaveModifiers: node => node.getModifiers() !== undefined,
    getModifiers: node => node.getModifiers(),
    isFunctionLike: node => ast.isFunctionLikeDeclaration(node),
    isMethodSignature: ast.isMethodSignatureDeclaration,
    isPropertySignature: ast.isPropertySignatureDeclaration,
    createScanner(_target, skipTrivia, variant, text) {
      const scanner = ast.createScanner(skipTrivia, variant, text);
      return { ...scanner, getTextPos: scanner.getTokenEnd };
    },
    native: {
      api,
      releaseProgram,
      profile(stage) {
        if (!profile.enabled || !api.getTimingInfo) return;
        const { totals } = api.getTimingInfo();
        profile.record(`ts.native.${stage}`, Object.fromEntries(Object.entries(totals)
          .map(([key, value]) => [key, value - (previousTiming[key] ?? 0)])));
        previousTiming = totals;
      },
      libraryUrl(file) {
        if (/^[a-f0-9]{40}$/.test(data.gitHead)) {
          return `https://github.com/microsoft/TypeScript/blob/${data.gitHead}/tsc/internal/bundled/libs/${file}`;
        }
        return `https://cdn.jsdelivr.net/npm/@typescript/typescript-linux-x64@${encodeURIComponent(data.version)}/lib/${file}`;
      },
      openProgram(config, entry, additional, defaults) {
        const parsed = config && api.parseConfigFile(path.resolve(config));
        const options = { ...defaults, ...parsed?.options, noEmit: true };
        let program;
        if (inputs) {
          // Reuse the compiler process, but invalidate its filesystem and build
          // a fresh program. Targeted snapshot updates are a later optimization.
          // This also makes each request's input observations self-contained.
          releaseProgram();
          snapshot = api.createSnapshot({ fileNotifications: { invalidateAll: true },
            createPrograms: [{ rootFiles: [...new Set([entry, ...additional])], compilerOptions: options }] });
          program = snapshot.operation.createdPrograms[0];
        } else {
          program = api.createProgram([...new Set([entry, ...additional])], options);
        }
        activeProgram = program;
        const checker = cachedChecker(program.getProject().checker, SyntaxKind, api, apiModule.SymbolFlags.Alias);
        const libraryFiles = new Map();
        let fileNames;
        const diagnostics = [
          ...(parsed?.errors ?? []).filter(diagnostic => diagnostic.code !== 18003),
          ...api.batch(
            program.getGlobalDiagnostics.gen(),
            program.getProgramDiagnostics.gen(),
            program.getSyntacticDiagnostics.gen(),
            program.getSemanticDiagnostics.gen(),
          ).flat(),
        ];
        return { program: {
          getSourceFileNames: () => program.getSourceFileNames(),
          getTypeChecker: () => checker,
          getSourceFile: program.getSourceFile,
          fileNameForPath(key) {
            fileNames ??= new Map(program.getSourceFileNames().map(file => [
              api.getCanonicalFileName(file.replaceAll("\\", "/")), file,
            ]));
            return fileNames.get(key);
          },
          isSourceFileDefaultLibrary(file) {
            if (!libraryFiles.has(file.path)) {
              libraryFiles.set(file.path, program.getSourceFileMetadataByPath(file.path)?.isDefaultLibrary);
            }
            return libraryFiles.get(file.path);
          },
        }, diagnostics: diagnostics.map(diagnostic => ({
          ...diagnostic,
          messageText: diagnostic,
          file: diagnostic.fileName ? program.getSourceFile(diagnostic.fileName) : undefined,
          start: diagnostic.pos >= 0 ? diagnostic.pos : undefined,
          length: diagnostic.end - diagnostic.pos,
        })) };
      },
      close() {
        if (closed) return;
        closed = true;
        try {
          releaseProgram();
        } finally {
          api.close();
        }
      },
    },
  };
}

function cachedChecker(checker, kind, api, aliasFlag) {
  const symbols = new WeakMap();
  const moduleExports = new WeakMap();
  const declaredTypes = new WeakMap();
  const properties = new WeakMap();
  const aliases = new WeakMap();
  const siblings = new WeakMap();
  const inherited = new WeakMap();
  const propertyStrings = new WeakMap();
  const prepared = new WeakSet();
  const simpleInterfaces = new WeakSet();
  const prefetched = profile.enabled ? new WeakSet() : undefined;
  // Types can change with the enclosing declaration (notably generic bases).
  // Keep caches per program and per location; never reuse across compiler sessions.
  const typesByLocation = new WeakMap();
  const signatures = new Map();
  const returns = new WeakMap();
  function prepare(items, cache, query) {
    const missing = [...new Set(items)].filter(item => !cache.has(item));
    for (let start = 0; start < missing.length; start += 256) {
      const batch = missing.slice(start, start + 256);
      const values = api.batch(...batch.map(query));
      batch.forEach((item, index) => cache.set(item, values[index]));
    }
  }
  function signatureCache(kind) {
    if (!signatures.has(kind)) signatures.set(kind, new WeakMap());
    return signatures.get(kind);
  }
  function locationTypes(location) {
    if (!typesByLocation.has(location)) typesByLocation.set(location, new WeakMap());
    return typesByLocation.get(location);
  }
  function prepareProperties(pending, flags) {
    const types = api.batch(...pending.map(([owner, member]) =>
      checker.getTypeOfSymbolAtLocation.gen(member, owner)));
    const render = [];
    pending.forEach(([owner, member], index) => {
      const type = types[index];
      locationTypes(owner).set(member, type);
      const strings = propertyStrings.get(owner);
      if (!strings.has(type)) {
        strings.set(type, undefined);
        render.push([owner, type]);
      }
    });
    const texts = api.batch(...render.map(([owner, type]) => checker.typeToString.gen(type, owner, flags)));
    render.forEach(([owner, type], index) => propertyStrings.get(owner).set(type, texts[index]));
  }
  function lookup(node) {
    if (!node) return undefined;
    if (prefetched?.delete(node)) profile.count(`ts.prefetch.used.${kind[node.kind]}`);
    if (!symbols.has(node)) {
      profile.count("ts.symbol_cache.misses");
      const value = node.kind === kind.SourceFile
        ? checker.getSymbolOfSourceFile(node.fileName)
        : checker.getSymbolAtLocation(node);
      symbols.set(node, value);
    }
    return symbols.get(node);
  }
  function resolveLocations(locations) {
    for (let start = 0; start < locations.length; start += 256) {
      const batch = locations.slice(start, start + 256);
      const results = checker.getSymbolAtLocation(batch);
      batch.forEach((node, index) => symbols.set(node, results[index]));
      prepare(results.filter(symbol => symbol && (symbol.flags & aliasFlag)), aliases,
        symbol => checker.getAliasedSymbol.gen(symbol));
    }
    if (prefetched) for (const node of locations) {
      prefetched.add(node);
      profile.count(`ts.prefetch.queried.${kind[node.kind]}`);
    }
  }
  return {
    independentBinding: node => node.kind === kind.PropertySignature && simpleInterfaces.has(node.parent),
    prepareEntries(files, rollup) {
      // Many packages expose hundreds of tiny declaration files. Resolve
      // their module boundaries together before visiting individual exports.
      const roots = checker.getSymbolOfSourceFile(files.map(file => file.fileName));
      files.forEach((file, i) => symbols.set(file, roots[i]));
      prepare(roots.filter(Boolean), moduleExports, symbol => checker.getExportsOfModule.gen(symbol));
      this.prepareFile(files, rollup);
    },
    prepareFile(input, rollup) {
      if (prepared.has(input)) return;
      const files = Array.isArray(input) ? input.filter(file => !prepared.has(file)) : [input];
      const locations = [];
      const owners = [];
      let declarationsOnly;
      function visit(node) {
        if (declarationsOnly && node.kind === kind.ImportDeclaration) return;
        // A uniquely named property in a single, unmerged declaration
        // forms its own binding. Defer these names until we know the owner.
        if (declarationsOnly && node.kind === kind.InterfaceDeclaration) {
          const names = new Set();
          if (node.members.length && node.members.every(member => {
            if (member.kind !== kind.PropertySignature || member.name?.kind !== kind.Identifier || names.has(member.name.text)) return false;
            names.add(member.name.text);
            return true;
          })) {
            owners.push(node);
            simpleInterfaces.add(node);
          }
        }
        if (node.kind === kind.Identifier && node.parent?.kind === kind.PropertySignature && node.parent.name === node && simpleInterfaces.has(node.parent.parent)) return;
        if (node.kind === kind.Identifier || node.kind === kind.PrivateIdentifier || node.kind === kind.ComputedPropertyName
          || (node.kind === kind.StringLiteral || node.kind === kind.NumericLiteral)
            && (node.parent?.name === node || node.parent?.moduleSpecifier === node)) locations.push(node);
        node.forEachChild(visit);
      }
      for (const file of files) {
        prepared.add(file);
        declarationsOnly = file.isDeclarationFile && !rollup;
        visit(file);
      }
      resolveLocations(locations);
      const ambiguous = [];
      for (const owner of owners) {
        const declarations = symbols.get(owner.name)?.declarations;
        if (declarations?.length === 1 && resolveNode(declarations[0]) === owner) continue;
        simpleInterfaces.delete(owner);
        for (const member of owner.members) ambiguous.push(member.name);
      }
      resolveLocations(ambiguous);
      // Exported classes and interfaces with an extends clause need the same
      // two checker queries for inherited members. Batch across those siblings.
      const derived = files.flatMap(file => file.isDeclarationFile ? file.statements.filter(node =>
        (node.kind === kind.InterfaceDeclaration || node.kind === kind.ClassDeclaration)
        && node.heritageClauses?.some(clause => clause.token === kind.ExtendsKeyword)
        && node.getModifiers()?.some(modifier => modifier.kind === kind.ExportKeyword)) : []);
      for (let start = 0; start < derived.length; start += 64) {
        const nodes = derived.slice(start, start + 64);
        if (nodes.length > 1) for (const node of nodes) siblings.set(node, nodes);
        const types = checker.getTypeAtLocation(nodes);
        nodes.forEach((node, index) => declaredTypes.set(node, types[index]));
        prepare(types, properties, type => checker.getPropertiesOfType.gen(type));
      }
    },
    getSymbolAtLocation: lookup,
    prepareAliases(symbols) {
      prepare(symbols, aliases, symbol => checker.getAliasedSymbol.gen(symbol));
    },
    getAliasedSymbol(symbol) {
      if (!aliases.has(symbol)) aliases.set(symbol, checker.getAliasedSymbol(symbol));
      return aliases.get(symbol);
    },
    getExportsOfModule: memo(checker.getExportsOfModule, moduleExports),
    getFullyQualifiedName: memo(checker.getFullyQualifiedName),
    getTypeAtLocation: memo(checker.getTypeAtLocation, declaredTypes),
    getPropertiesOfType: memo(checker.getPropertiesOfType, properties),
    inheritedProperties(node, resolve, flags) {
      const group = siblings.get(node);
      if (group) {
        // Share round trips across derived declarations while keeping all
        // instantiated types and spellings scoped to their original owner.
        const pending = [];
        for (const owner of group) {
          siblings.delete(owner);
          // Large bases use the ordinary windowed path. Bound speculative
          // work even if only one of these sibling exports is reachable.
          if (properties.get(declaredTypes.get(owner)).length > 256 - pending.length) continue;
          const members = resolve(owner);
          inherited.set(owner, members);
          propertyStrings.set(owner, new Map());
          for (const { member, visible } of members) {
            if (visible.every(decl => decl.kind === kind.PropertySignature || decl.kind === kind.PropertyDeclaration)) {
              pending.push([owner, member]);
            }
          }
        }
        if (pending.length) prepareProperties(pending, flags);
      }
      const members = inherited.get(node) ?? resolve(node);
      inherited.delete(node);
      return members;
    },
    prepareTypes(symbols, location) {
      prepare(symbols, locationTypes(location), symbol => checker.getTypeOfSymbolAtLocation.gen(symbol, location));
    },
    getTypeOfSymbolAtLocation(symbol, location) {
      const cache = locationTypes(location);
      if (!cache.has(symbol)) cache.set(symbol, checker.getTypeOfSymbolAtLocation(symbol, location));
      return cache.get(symbol);
    },
    prepareSignatures(types, kind) {
      prepare(types, signatureCache(kind), type => checker.getSignaturesOfType.gen(type, kind));
    },
    getSignaturesOfType(type, kind) {
      const cache = signatureCache(kind);
      if (!cache.has(type)) cache.set(type, checker.getSignaturesOfType(type, kind));
      return cache.get(type);
    },
    prepareReturns(calls) {
      prepare(calls, returns, call => checker.getReturnTypeOfSignature.gen(call));
    },
    getReturnTypeOfSignature(call) {
      if (!returns.has(call)) returns.set(call, checker.getReturnTypeOfSignature(call));
      return returns.get(call);
    },
    typeStrings(types, location, flags) {
      const strings = propertyStrings.get(location) ?? new Map();
      propertyStrings.delete(location);
      prepare(types, strings, type => checker.typeToString.gen(type, location, flags));
      return strings;
    },
    getTypeArguments: memo(checker.getTypeArguments),
    isTupleType: checker.isTupleType,
    typeToString: checker.typeToString,
  };
}

function memo(read, values = new WeakMap()) {
  return item => {
    if (!values.has(item)) values.set(item, read(item));
    return values.get(item);
  };
}

function findConfigFile(start, exists) {
  for (let current = start; ; current = path.dirname(current)) {
    const config = path.join(current, "tsconfig.json");
    if (exists(config)) return config;
    if (path.dirname(current) === current) return undefined;
  }
}

function readText(filename) {
  try {
    return fs.readFileSync(filename, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
    return undefined;
  }
}

function flattenDiagnosticMessageText(message, newline, indent = "") {
  if (typeof message === "string") return message;
  if (!message) return "";
  return indent + message.text + (message.messageChain ?? [])
    .map(next => newline + flattenDiagnosticMessageText(next, newline, indent + "  ")).join("");
}

module.exports = { openNativeCompiler };
