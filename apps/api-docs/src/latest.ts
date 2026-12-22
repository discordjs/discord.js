import type { Manifest } from "@graindoc/reference/client/npm/entries";
import { exactVersion } from "@graindoc/reference/lib/address";
import { catalog } from "./catalog.ts";

export function latestPackage(path: string) {
  if (path === "/") return catalog.find((p) => p.name === "discord.js");
  return catalog.find((p) => path === "/npm/" + p.name || path === "/npm/" + p.name + "/latest");
}

export type ReleaseManifest = Manifest & { integrity: string };
export function releaseManifest(name: string, manifest: Manifest): ReleaseManifest {
  if (manifest.name !== name || !exactVersion(manifest.version)) throw Error("Unexpected npm release");
  const dist = manifest.dist;
  let integrity = dist.integrity;
  if (!integrity && dist.shasum && /^[a-f0-9]{40}$/i.test(dist.shasum)) {
    const bytes = dist.shasum.match(/../g)!.map((hex) => parseInt(hex, 16));
    integrity = "sha1-" + btoa(String.fromCharCode(...bytes));
  }
  if (!integrity || !/^sha(?:512|384|256|1)-[a-zA-Z0-9+/]{27,86}={0,2}$/.test(integrity))
    throw Error("Missing npm archive integrity");
  // download() checks this exact digest before any source is parsed.
  return { ...manifest, integrity, dist: { ...dist, integrity } };
}

export function revision(release: ReleaseManifest) {
  return release.version + "@" + release.integrity;
}
