// Session-local observations, including negative resolution probes. No mtime-only
// content cache: every reuse checks the bytes that could affect the result.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { fileURLToPath } = require('node:url');
const original = Object.fromEntries(['readFileSync', 'statSync', 'lstatSync', 'existsSync', 'readdirSync', 'realpathSync', 'readlinkSync', 'openSync', 'readSync', 'closeSync'].map(key => [key, fs[key]]));

function inputs() {
  let active;
  let busy = false;
  let unstable = false;
  let guards;
  let protecting = false;
  const buffer = Buffer.allocUnsafe(64 * 1024);
  const digest = value => crypto.createHash('sha256').update(value).digest('hex');
  const absent = error => ['ENOENT', 'ENOTDIR', 'EISDIR', 'EINVAL'].includes(error.code) ? `error:${error.code}` : undefined;
  const metadata = info => info ? JSON.stringify([info.mode, info.isDirectory() ? 0 : info.size,
    info.isDirectory() ? 0 : info.mtimeMs, info.isDirectory() ? 0 : info.ctimeMs]) : 'missing';
  const names = entries => JSON.stringify(entries.map(name => name.toString()).sort());
  const types = entries => JSON.stringify(entries.map(item => [item.name.toString(), item.isDirectory(), item.isFile(), item.isSymbolicLink()]).sort((a, b) => a[0].localeCompare(b[0])));
  function fingerprint(kind, file) {
    try {
      if (kind === 'content') {
        const hash = crypto.createHash('sha256');
        const fd = original.openSync(file, 'r');
        try {
          for (;;) {
            const length = original.readSync(fd, buffer, 0, buffer.length, null);
            if (!length) break;
            hash.update(buffer.subarray(0, length));
          }
        } finally { original.closeSync(fd); }
        return hash.digest('hex');
      }
      if (kind === 'names') return names(original.readdirSync(file));
      if (kind === 'types') return types(original.readdirSync(file, { withFileTypes: true }));
      if (kind === 'entries') return JSON.stringify(original.readdirSync(file, { withFileTypes: true }).map(item => {
        const value = [item.name, item.isDirectory(), item.isFile(), item.isSymbolicLink()];
        if (item.isSymbolicLink()) {
          const target = path.join(file, item.name);
          try {
            const info = original.statSync(target);
            value.push(original.realpathSync(target), info.isDirectory(), info.isFile());
          } catch (error) { if (!absent(error)) throw error; value.push(absent(error)); }
        }
        return value;
      }).sort((a, b) => a[0].localeCompare(b[0])));
      if (kind === 'realpath') return original.realpathSync(file);
      if (kind === 'link') return original.readlinkSync(file);
      if (kind === 'exists') return String(original.existsSync(file));
      const info = (kind.startsWith('lstat') ? original.lstatSync : original.statSync)(file, { throwIfNoEntry: !kind.endsWith('Optional') });
      if (kind === 'file') return String(info.isFile());
      if (kind === 'directory') return String(info.isDirectory());
      // Directory timestamps change when unrelated outputs are written. Only
      // listings, when actually requested, authorize directory-content reuse.
      return metadata(info);
    } catch (error) {
      if (absent(error)) return absent(error);
      throw error;
    }
  }
  function record(kind, file, value) {
    if (!active || busy) return;
    if (file instanceof URL) file = fileURLToPath(file);
    if (Buffer.isBuffer(file)) file = file.toString();
    if (typeof file !== 'string') { unstable = true; return; }
    busy = true;
    try {
      file = path.resolve(file);
      const key = JSON.stringify([kind, file]);
      value ??= fingerprint(kind, file);
      if (active.has(key) && active.get(key) !== value) unstable = true;
      active.set(key, value);
      if (protecting) guards.set(key, value);
    } catch { unstable = true; }
    finally { busy = false; }
  }
  const kinds = { statSync: 'stat', lstatSync: 'lstat', existsSync: 'exists', readdirSync: 'names', realpathSync: 'realpath', readlinkSync: 'link' };
  for (const [method, baseKind] of Object.entries(kinds)) {
    const wrapper = function(file, ...args) {
      const kind = method === 'readdirSync' && args[0]?.withFileTypes ? 'types'
        : (baseKind === 'stat' || baseKind === 'lstat') && args[0]?.throwIfNoEntry === false ? baseKind + 'Optional' : baseKind;
      let result;
      try { result = original[method].call(this, file, ...args); }
      catch (error) { if (absent(error)) record(kind, file, absent(error)); else if (active) unstable = true; throw error; }
      // Record what the compiler actually saw, not a second filesystem probe
      // that might already observe a concurrent edit or newly created file.
      try {
        if (active && (args[0]?.recursive || args[0]?.bigint)) unstable = true;
        const value = kind === 'names' ? names(result) : kind === 'types' ? types(result)
          : kind.startsWith('stat') || kind.startsWith('lstat') ? metadata(result) : String(result);
        record(kind, file, value);
      } catch { if (active) unstable = true; }
      return result;
    };
    if (method === 'realpathSync') wrapper.native = wrapper;
    fs[method] = wrapper;
  }
  fs.readFileSync = function(file, ...args) {
    let result;
    try { result = original.readFileSync.call(this, file, ...args); }
    catch (error) { if (absent(error)) record('content', file, absent(error)); else if (active) unstable = true; throw error; }
    try {
      // Text decoding may be lossy; retain the raw byte fingerprint and disable
      // reuse when the returned text cannot represent those same bytes.
      if (Buffer.isBuffer(result)) record('content', file, digest(result));
      else {
        const actual = fingerprint('content', file);
        if (active && actual !== digest(Buffer.from(result, typeof args[0] === 'string' ? args[0] : args[0]?.encoding ?? 'utf8'))) unstable = true;
        record('content', file, actual);
      }
    } catch { if (active) unstable = true; }
    return result;
  };
  function tree(root, seen = new Set(), skipDependencies = false) {
    record('realpath', root);
    let real;
    try { real = original.realpathSync(root); } catch { record('content', root); return; }
    if (seen.has(real)) return;
    seen.add(real);
    try {
      const info = original.statSync(real);
      if (info.isDirectory()) {
        record('entries', real);
        for (const name of original.readdirSync(real)) {
          if (skipDependencies && name === 'node_modules') continue;
          tree(path.join(real, name), seen, skipDependencies);
        }
      } else if (info.isFile()) record('content', real);
      else unstable = true;
    } catch { unstable = true; }
  }
  return {
    begin(seed) { active = new Map(seed); guards = new Map(); unstable = false; },
    end() { const result = { observations: active, guards, stable: !unstable }; active = undefined; return result; },
    record, tree,
    protect(action) { protecting = true; try { action(); } finally { protecting = false; } },
    matches(observations, proseFile) {
      if (!observations) return false;
      try {
        for (const [key, expected] of observations) {
          const [kind, file] = JSON.parse(key);
          const actual = fingerprint(kind, file);
          if (actual === expected) continue;
          if (file === proseFile) {
            if (kind === 'content' && !actual.startsWith('error:') && !expected.startsWith('error:')) continue;
            if (/^[l]?stat(?:Optional)?$/.test(kind) && actual.startsWith('[') && expected.startsWith('[')) {
              const [mode, size] = JSON.parse(actual);
              const [oldMode, oldSize] = JSON.parse(expected);
              if (mode === oldMode && size === oldSize) continue;
            }
          }
          return false;
        }
        return true;
      }
      catch { return false; }
    },
    carryForward(observations, capture, proseFile) {
      for (const [key, value] of observations) {
        const [kind, file] = JSON.parse(key);
        const current = capture.observations.get(key);
        if (file === proseFile && (kind === 'content' || /^[l]?stat(?:Optional)?$/.test(kind))) continue;
        if (current !== undefined && current !== value) return false;
        if (current === undefined) {
          capture.observations.set(key, value);
        }
      }
      return true;
    },
    callbacks(serverFS) {
      const kinds = { readFile: 'content', fileExists: 'file', directoryExists: 'directory', getAccessibleEntries: 'entries', realpath: 'realpath', stat: 'stat' };
      return { ...Object.fromEntries(Object.entries(kinds).map(([name, kind]) => [name, file => { record(kind, file); return serverFS.useOS; }])), writeFile: serverFS.error, removeFile: serverFS.error };
    },
  };
}
module.exports = { inputs };
