const path = require("node:path");
const fs = require("node:fs");
const { createRequire } = require("node:module");

function docConfig(ts, root) {
  const config = path.join(root, "tsdoc.json");
  return fs.existsSync(config) ? load(ts, config, new Set()) : {};
}

function load(ts, filename, active) {
  const actual = fs.realpathSync(filename);
  if (active.has(actual)) throw new Error(`Cyclic TSDoc configuration: ${actual}`);
  active.add(actual);
  const text = fs.readFileSync(actual, "utf8");
  const parsed = ts.parseConfigFileTextToJson(actual, text);
  if (parsed.error) throw new Error(ts.flattenDiagnosticMessageText(parsed.error.messageText, "\n"));
  const config = parsed.config;
  const resolved = new Map();
  const requireFrom = createRequire(actual);
  for (const extension of config.extends ?? []) {
    ts.grainInputs?.trackResolution(actual, extension);
    const inherited = load(ts, resolveConfig(requireFrom, extension), active);
    for (const [name, rule] of Object.entries(inherited)) resolved.set(name, rule);
  }
  for (const { tagName, syntaxKind, allowMultiple } of config.tagDefinitions ?? []) {
    if (!/^@[A-Za-z][A-Za-z0-9]*$/.test(tagName)) throw new Error(`Invalid TSDoc tag ${tagName}`);
    resolved.set(tagName.slice(1), { syntaxKind, allowMultiple: Boolean(allowMultiple), supported: true });
  }
  for (const [tagName, supported] of Object.entries(config.supportForTags ?? {})) {
    const name = tagName.slice(1);
    resolved.set(name, { ...resolved.get(name), supported });
  }
  active.delete(actual);
  return Object.fromEntries(resolved);
}

function resolveConfig(requireFrom, specifier) {
  try {
    return requireFrom.resolve(specifier);
  } catch (error) {
    // Package exports describe runtime imports. TSDoc configs can inherit
    // JSON files shipped inside the package without a runtime export.
    if (error.code !== "ERR_PACKAGE_PATH_NOT_EXPORTED") throw error;
    const segments = specifier.split("/");
    const packageName = segments.splice(0, specifier.startsWith("@") ? 2 : 1).join("/");
    if (!packageName || !segments.length || !specifier.endsWith(".json")
      || specifier.split("/").some(part => !part || part === "." || part === ".." || part.includes("\\"))) {
      throw error;
    }
    for (const directory of requireFrom.resolve.paths(packageName) ?? []) {
      const root = path.join(directory, packageName);
      if (!fs.existsSync(path.join(root, "package.json"))) continue;
      const file = path.join(root, ...segments);
      if (fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return file;
      break;
    }
    throw error;
  }
}

module.exports = { docConfig };
