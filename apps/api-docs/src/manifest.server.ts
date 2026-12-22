import { catalog } from "./catalog.ts";
import { releaseManifest, type ReleaseManifest } from "./latest.ts";
import type { Manifest } from "@graindoc/reference/client/npm/entries";

// Only immutable data crosses requests. Never share in-flight Worker I/O.
const recent = new Map<string, { expires: number; manifest: ReleaseManifest }>();
export async function fetchManifest(name: string, version: string) {
  const response = await fetch("https://registry.npmjs.org/" + encodeURIComponent(name) + "/" + version, {
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw Error("npm metadata unavailable (" + response.status + ")");
  const manifest: Manifest = await response.json();
  if (manifest.name !== name || (version !== "latest" && manifest.version !== version))
    throw Error("Unexpected npm release");
  return manifest;
}
export async function latestManifest(name: string) {
  if (!catalog.some((p) => p.name === name)) throw Error("Unknown package");
  const cached = recent.get(name);
  if (cached && cached.expires > Date.now()) return cached.manifest;
  const manifest = releaseManifest(name, await fetchManifest(name, "latest"));
  recent.set(name, { manifest, expires: Date.now() + 60000 });
  return manifest;
}
