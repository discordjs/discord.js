const path = require("node:path");
const fs = require("node:fs");
const { declarationMaps } = require("./declaration-map.cjs");

function sourceReader(ts, program, root) {
  const files = new Map();
  const lookupMap = ts.native && declarationMaps(usableSource);
  const sourceMapper = ts.getSourceMapper?.({
    ...ts.sys,
    getCurrentDirectory: () => root,
    useCaseSensitiveFileNames: () => ts.sys.useCaseSensitiveFileNames,
    log() {},
    getProgram: () => program,
  });

  const relativeNames = new Map();
  function relative(file) {
    if (relativeNames.has(file)) return relativeNames.get(file);
    const name = path.relative(root, file).split(path.sep).join("/");
    const withinPackage = !name.startsWith("../") && !path.isAbsolute(name) && !name.split("/").includes("node_modules");
    const result = withinPackage ? name : undefined;
    relativeNames.set(file, result);
    return result;
  }

  function usableSource(file) {
    if (!file || !relative(file)) return false;
    if (!files.has(file)) files.set(file, fs.existsSync(file));
    return files.get(file);
  }

  function span(file, start, end) {
    const name = relative(file.fileName);
    if (name === undefined) return undefined;
    if (lookupMap) {
      const origin = lookupMap(file, start);
      const originEnd = origin && lookupMap(file, end);
      const mappedName = origin && relative(origin.file);
      if (mappedName && origin.file === originEnd?.file) {
        // Parameter properties can be emitted out of source order.
        const [line, column] = origin.position;
        const [endLine, endColumn] = originEnd.position;
        if ((line < endLine || (line === endLine && column <= endColumn)) && usableSource(origin.file)) {
          return { file: mappedName, start: origin.position, end: originEnd.position };
        }
      }
    }
    const origin = sourceMapper?.tryGetSourcePosition({ fileName: file.fileName, pos: start });
    const originEnd = origin && sourceMapper?.tryGetSourcePosition({ fileName: file.fileName, pos: end });
    const mappedName = origin && relative(origin.fileName);
    if (mappedName && origin?.fileName === originEnd?.fileName) {
      if (!files.has(origin.fileName)) {
        const text = ts.sys.readFile(origin.fileName);
        files.set(origin.fileName, text === undefined ? undefined
          : ts.createSourceFile(origin.fileName, text, ts.ScriptTarget.Latest));
      }
      const mapped = files.get(origin.fileName);
      if (mapped && origin.pos >= 0 && originEnd.pos >= origin.pos
        && originEnd.pos <= mapped.getEnd()) {
        return spanIn(mappedName, mapped, origin.pos, originEnd.pos);
      }
    }
    return spanIn(name, file, start, end);
  }

  return { span };
}

function spanIn(name, file, start, end) {
  const position = offset => {
    const { line, character } = file.getLineAndCharacterOfPosition(offset);
    return [line + 1, character + 1];
  };
  return { file: name, start: position(start), end: position(end) };
}

module.exports = { sourceReader, spanIn };
