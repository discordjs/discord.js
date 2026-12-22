const fs = require("node:fs");
const { SourceMap } = require("node:module");
const path = require("node:path");
const { fileURLToPath, pathToFileURL } = require("node:url");

function declarationMaps(usable) {
  const maps = new WeakMap();
  return (file, offset) => {
    if (!maps.has(file)) maps.set(file, loadMap(file, usable));
    const map = maps.get(file);
    if (!map) return undefined;
    const entry = findSourceEntry(map, file, offset);
    return entry?.originalSource && {
      file: entry.originalSource,
      position: [entry.originalLine + 1, entry.originalColumn + 1],
    };
  };
}

function findSourceEntry(map, file, offset) {
  const { line, character } = file.getLineAndCharacterOfPosition(offset);
  const previous = map.findEntry(line, character);
  if (previous.generatedLine === line && previous.generatedColumn === character) return previous;

  // The compiler maps to the next segment if there is no exact match. Node's
  // SourceMap returns the preceding segment, so find where that entry changes.
  function entryAt(position) {
    const { line, character } = file.getLineAndCharacterOfPosition(position);
    return map.findEntry(line, character);
  }
  function same(entry) {
    return entry.generatedLine === previous.generatedLine && entry.generatedColumn === previous.generatedColumn;
  }
  let end = file.text.length;
  if (same(entryAt(end))) return undefined;
  let start = offset + 1;
  while (start < end) {
    const mid = start + Math.floor((end - start) / 2);
    if (same(entryAt(mid))) start = mid + 1;
    else end = mid;
  }
  return entryAt(start);
}

function loadMap(file, usable) {
  if (!file.isDeclarationFile) return undefined;
  const reference = file.text.match(/\/\/[#@][ \t]*sourceMappingURL=(\S+)\s*$/)?.[1];
  try {
    let source;
    let base = pathToFileURL(file.fileName);
    if (reference?.startsWith("data:")) {
      const [header, data] = reference.split(/,(.*)/s);
      source = header.endsWith(";base64") ? Buffer.from(data, "base64").toString() : decodeURIComponent(data);
    } else {
      base = new URL(reference ?? path.basename(file.fileName) + ".map", base);
      if (base.protocol !== "file:") return undefined;
      source = fs.readFileSync(base, "utf8");
    }
    const map = JSON.parse(source);
    if (map.version !== 3 || !Array.isArray(map.sources)) return undefined;
    const sourceRoot = map.sourceRoot ? new URL(map.sourceRoot.replace(/\/?$/, "/"), base) : base;
    const sources = map.sources.map(source => {
      const url = new URL(source, sourceRoot);
      return url.protocol === "file:" ? fileURLToPath(url) : "";
    });
    // Many published declarations include maps but omit their original sources.
    // In a single-source map every valid segment has the same destination.
    if (sources.length === 1 && !usable(sources[0])) return undefined;
    return new SourceMap({ ...map, sourceRoot: "", sources });
  } catch {
    return undefined;
  }
}

module.exports = { declarationMaps };
