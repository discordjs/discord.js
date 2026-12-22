import { gzipSync } from "node:zlib";
import { download } from "@graindoc/reference/client/npm/archive";
import { choose, entries, type Manifest } from "@graindoc/reference/client/npm/entries";
import type { Pin } from "./catalog.ts";

type Binding = { memory: WebAssembly.Memory; reserve(size: number): number; generate(): number };
function compile(wasm: WebAssembly.Module, input: unknown) {
  // Each request owns its linear memory and virtual filesystem. Only the
  // compiled module is shared. The extractor has no filesystem or network.
  let binding: Binding;
  const wasi = {
    environ_sizes_get(count: number, size: number) {
      const data = new DataView(binding.memory.buffer);
      data.setUint32(count, 0, true);
      data.setUint32(size, 0, true);
      return 0;
    },
    environ_get() {
      return 0;
    },
    fd_prestat_get() {
      return 8;
    },
    random_get(ptr: number, size: number) {
      crypto.getRandomValues(new Uint8Array(binding.memory.buffer, ptr, size));
      return 0;
    },
    clock_time_get(_id: number, _precision: bigint, ptr: number) {
      new DataView(binding.memory.buffer).setBigUint64(ptr, BigInt(Date.now()) * 1000000n, true);
      return 0;
    },
    proc_exit() {
      throw Error("Extractor stopped");
    },
  };
  const blocks: Uint8Array[] = [];
  let length = 0;
  binding = new WebAssembly.Instance(wasm, {
    grain: {
      append_block(ptr: number, size: number) {
        const block = gzipSync(new Uint8Array(binding.memory.buffer, ptr, size), { level: 1 });
        blocks.push(block);
        length += block.byteLength;
        return length;
      },
    },
    wasi_snapshot_preview1: new Proxy(wasi, { get: (obj, k) => Reflect.get(obj, k) ?? (() => 52) }),
  }).exports as unknown as Binding;
  const bytes = new TextEncoder().encode(JSON.stringify(input));
  const ptr = binding.reserve(bytes.length);
  new Uint8Array(binding.memory.buffer, ptr, bytes.length).set(bytes);
  const size = binding.generate();
  const output = binding.reserve(size);
  // Copy the compact result so asynchronous I/O never retains WASM memory.
  const result = new Uint8Array(size + length);
  result.set(new Uint8Array(binding.memory.buffer, output, size));
  let offset = size;
  for (const block of blocks) {
    result.set(block, offset);
    offset += block.length;
  }
  return result;
}
export async function buildPack(
  wasm: WebAssembly.Module,
  pkg: Pin,
  manifest: Manifest,
  mark: (label: string) => void = () => {},
) {
  const name = pkg.name;
  if (manifest.name !== name || manifest.version !== pkg.version) throw Error("Wrong npm release");
  const sources: Record<string, string> = Object.create(null);
  const files = await download(manifest.dist, (path, text) => {
    sources[path] = text;
  });
  // No map and no known source layout means there is nothing extra to parse.
  const useDocs =
    name === "discord.js" ||
    Object.keys(sources).some((path) => path.endsWith(".map")) ||
    Object.values(files).some((text) => text.includes("sourceMappingURL=data:"));
  mark("archive");
  const points = entries(manifest, files);
  const entry = choose(points, { path: pkg.entry });
  if (!entry) throw Error("No declaration entry");
  return compile(wasm, {
    name,
    version: pkg.version,
    entry: entry.file,
    files,
    sources: useDocs ? sources : undefined,
    registry: {
      entry: pkg.entry,
      points: points.map((p) => p.point),
      dependencies: manifest.dependencies ?? {},
      details: {
        description: manifest.description,
        license: manifest.license,
        homepage: manifest.homepage,
        repository: (typeof manifest.repository === "string" ? manifest.repository : manifest.repository?.url)
          ?.replace(/^git\+/, "")
          .replace(/\.git$/, ""),
      },
    },
  });
}
