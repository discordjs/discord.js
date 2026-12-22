import { buildPack } from "./build-pack.ts";
import type { Pin } from "./catalog.ts";
import { releaseManifest } from "./latest.ts";
import { fetchManifest } from "./manifest.server.ts";

export async function buildPin(wasm: WebAssembly.Module, pkg: Pin) {
  const manifest = releaseManifest(pkg.name, await fetchManifest(pkg.name, pkg.version));
  return buildPack(wasm, pkg, manifest);
}
