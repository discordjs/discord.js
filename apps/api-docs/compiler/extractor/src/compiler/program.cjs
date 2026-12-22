const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");
const { openNativeCompiler } = require("./native.cjs");

function openCompiler(manifest, requested, inputs) {
  const fromProject = createRequire(manifest);
  if (requested) {
    const location = path.resolve(requested);
    const manifest = compilerManifest(location);
    return manifest?.data.exports?.["./sync"] ? openNativeCompiler(manifest, inputs) : legacyCompiler(require(manifest?.root ?? location), manifest?.root ?? path.dirname(location));
  }
  const fromCaller = createRequire(path.join(process.cwd(), "package.json"));
  for (const resolve of [fromCaller, fromProject]) {
    for (const name of ["grain-typescript", "typescript"]) {
      let filename;
      try {
        filename = resolve.resolve(name + "/package.json");
      } catch (error) {
        if (error.code !== "MODULE_NOT_FOUND") throw error;
        continue;
      }
      const manifest = compilerManifest(filename);
      if (manifest?.data.exports?.["./sync"]) return openNativeCompiler(manifest, inputs);
    }
  }
  return legacyCompiler(fromProject("typescript"), path.dirname(fromProject.resolve("typescript/package.json")));
}

function legacyCompiler(compiler, root) {
  if (typeof compiler.createProgram !== "function") {
    throw new Error("Install TypeScript 7.1 or newer for the Go compiler API, or select a TypeScript installation with the JavaScript compiler API");
  }
  return { ...compiler, grainCompilerRoot: root };
}

function compilerManifest(location) {
  const filename = fs.statSync(location, { throwIfNoEntry: false })?.isDirectory()
    ? path.join(location, "package.json")
    : path.basename(location) === "package.json" ? location : undefined;
  if (!filename || !fs.existsSync(filename)) return undefined;
  return { root: path.dirname(filename), data: JSON.parse(fs.readFileSync(filename, "utf8")) };
}

function openProgram(ts, entry, explicitConfig, hosted = false, additional = []) {
  const config = hosted ? undefined : explicitConfig ?? ts.findConfigFile(path.dirname(entry), ts.sys.fileExists);
  let options = {
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    target: ts.ScriptTarget.ESNext,
  };
  if (ts.native) return ts.native.openProgram(config, entry, additional, options);
  let diagnostics = [];
  if (config) {
    const loaded = ts.readConfigFile(config, ts.sys.readFile);
    if (loaded.error) {
      diagnostics.push(loaded.error);
    } else {
      const parsed = ts.parseJsonConfigFileContent(loaded.config, ts.sys, path.dirname(config));
      options = { target: options.target, ...parsed.options };
      diagnostics = parsed.errors.filter(diagnostic => diagnostic.code !== 18003);
    }
  }
  const program = ts.createProgram([...new Set([entry, ...additional])], { ...options, noEmit: true });
  return { program, diagnostics: [...diagnostics, ...ts.getPreEmitDiagnostics(program)] };
}

function resolveHostedEntry(ts, hosted, manifest, additional) {
  const allowed = [path.dirname(manifest)];
  if (hosted.types_manifest) allowed.push(path.dirname(fs.realpathSync(hosted.types_manifest)));
  const within = entry => allowed.find(root => {
    const relative = path.relative(root, entry);
    return relative && relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative);
  });
  const options = {
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
  };
  const modes = hosted.mode === "auto" ? ["import", "require"] : [hosted.mode];
  const resolver = ts.native?.api.createModuleResolver(options);
  try {
    for (const mode of modes) {
      const settings = mode === "import"
        ? ["__grain_import__.mts", ts.ModuleKind.ESNext]
        : ["__grain_require__.cts", ts.ModuleKind.CommonJS];
      const resolution = resolver ? resolver.resolveModuleName(
        hosted.specifier, hosted.workspace, settings[1],
      ).resolvedModule : ts.resolveModuleName(
        hosted.specifier, path.join(hosted.workspace, settings[0]), options, ts.sys,
        undefined, undefined, settings[1],
      ).resolvedModule;
      if (resolution && /\.d\.[cm]?ts$/.test(resolution.resolvedFileName)) {
        const actual = fs.realpathSync(resolution.resolvedFileName);
        const root = within(actual);
        if (root) return { entry: actual, root };
      }
    }
  } finally {
    resolver?.dispose();
  }
  if (hosted.subpath === ".") {
    const candidate = additional.findIndex(({ file }) => within(file));
    if (candidate >= 0) {
      const [{ file, ...primary }] = additional.splice(candidate, 1);
      return { entry: file, root: within(file), primary };
    }
  }
  return undefined;
}

function packageManifest(start, projectRoot, projectManifest) {
  for (let current = start; ; current = path.dirname(current)) {
    // The explicit manifest defines the local package even if it has a
    // different filename. Nested dependencies keep their own identities.
    const manifest = current === projectRoot ? projectManifest : path.join(current, "package.json");
    if (fs.existsSync(manifest)) {
      const data = JSON.parse(fs.readFileSync(manifest, "utf8"));
      if (data.name && data.version) {
        return { ...data, root: current };
      }
    }
    if (path.dirname(current) === current) return undefined;
  }
}

module.exports = { openCompiler, openProgram, packageManifest, resolveHostedEntry };
