// The optional source reader receives text only. No installs, lifecycle
// scripts, symlinks or package JavaScript run in the browser.
const decoder = new TextDecoder();
export async function bounded(stream: ReadableStream<Uint8Array>, limit: number) {
  const reader = stream.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      void reader.cancel();
      throw Error("This package exceeds the browser extraction limit.");
    }
    chunks.push(value);
  }
  const buffer = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    buffer.set(chunk, offset);
    offset += chunk.length;
  }
  return buffer;
}

type SourceReader = (path: string, source: string) => void;

export function declarations(bytes: Uint8Array, readSource?: SourceReader) {
  const field = (start: number, n: number) => decoder.decode(bytes.subarray(start, start + n)).split("\0")[0];
  const files: Record<string, string> = Object.create(null);
  let longName = "";
  let total = 0;
  let sourceBytes = 0;
  for (let i = 0; i + 512 <= bytes.length;) {
    const name = field(i, 100);
    if (!name) break;
    const prefix = field(i + 345, 155);
    const size = Number.parseInt(field(i + 124, 12), 8);
    const kind = field(i + 156, 1);
    const start = i + 512;
    if (!Number.isSafeInteger(size) || size < 0 || start + size > bytes.length)
      throw Error("Invalid npm archive.");
    i = start + Math.ceil(size / 512) * 512;
    if (kind === "L" || kind === "x") {
      const value = field(start, size);
      longName = kind === "L" ? value : (value.match(/(?:^|\n)\d+ path=([^\n]+)/)?.[1] ?? "");
      continue;
    }
    // DefinitelyTyped archives use the library name as their enclosing directory.
    const full = longName || (prefix ? prefix + "/" : "") + name;
    const path = full.slice(full.indexOf("/") + 1);
    longName = "";
    if (kind && kind !== "0") continue;
    if (/[\\:\0]/.test(path) || path.split("/").some((s) => !s || s === "." || s === "..")) continue;
    if (!/\.d\.[cm]?ts$/.test(path)) {
      if (readSource && /(?:\.[cm]?js|\.d\.[cm]?ts\.map)$/.test(path) && !path.split("/").includes("node_modules")
        && size <= 2 * 1024 * 1024 && sourceBytes + size <= 8 * 1024 * 1024) {
        sourceBytes += size;
        readSource(path, decoder.decode(bytes.subarray(start,start+size)));
      }
      continue;
    }
    total += size;
    if (total > 24 * 1024 * 1024) throw Error("The declarations are too large for browser extraction.");
    files[path] = decoder.decode(bytes.subarray(start, start + size));
  }
  return files;
}

export async function download(dist: { tarball: string; integrity?: string }, readSource?: SourceReader) {
  const url = new URL(dist.tarball);
  if (url.origin !== "https://registry.npmjs.org") throw Error("Unsupported npm archive host.");
  const response = await fetch(url, {
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok || !response.body) throw Error("Could not download the npm archive.");
  const data = await bounded(response.body, 32 * 1024 * 1024);
  if (dist.integrity) {
    const [algorithm, expected] = dist.integrity.split("-");
    if (!/^sha(1|256|384|512)$/.test(algorithm)) throw Error("Unknown npm integrity format.");
    const hash = await crypto.subtle.digest(algorithm.replace("sha", "SHA-"), data);
    if (btoa(String.fromCharCode(...new Uint8Array(hash))) !== expected)
      throw Error("npm archive integrity mismatch.");
  }
  const raw = new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip"));
  return declarations(await bounded(raw, 96 * 1024 * 1024), readSource);
}
