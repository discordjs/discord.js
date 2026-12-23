import { site } from "../catalog";
import { DurableObject, exports as worker } from "cloudflare:workers";
import { buildPack } from "@graindoc/reference/extract";
import { fetchManifest, type ReleaseManifest } from "@graindoc/reference/manifest";
import { pinnedAsset, type Pin } from "@graindoc/reference/paths";
import wasm from "@graindoc/reference/worker.wasm";
import { ReleaseStore } from "./storage";

export function database(name: string) {
  if (!site.catalog.some((pkg) => pkg.name === name)) throw Error("Unknown package");
  return worker.PackageDatabase.getByName(name);
}

export class PackageDatabase extends DurableObject<Env> {
  private store = new ReleaseStore(this.ctx.storage.sql);
  private latest?: { manifest: ReleaseManifest; expires: number };

  private async manifest(name: string) {
    if (this.latest && this.latest.expires > Date.now()) return this.latest.manifest;
    const manifest = await fetchManifest(name, "latest");
    this.latest = { manifest, expires: Date.now() + 60_000 };
    return manifest;
  }

  async open(pin: Pin, latest: boolean) {
    const manifest = latest ? await this.manifest(pin.name) : undefined;
    const pkg = manifest ? { ...pin, version: manifest.version } : pin;
    const key = manifest
      ? [
          "v2",
          __EXTRACTOR__,
          pkg.name + "@" + pkg.version,
          encodeURIComponent(manifest.integrity),
          encodeURIComponent(pkg.entry),
        ].join("/") + ".pack"
      : pinnedAsset(pkg, __EXTRACTOR__) + ".pack";
    const index = this.store.index(key);
    if (index) return { key, index };

    // Only a trusted route can import a release. Concurrent cold opens share the first commit.
    return this.ctx.blockConcurrencyWhile(async () => {
      const existing = this.store.index(key);
      if (existing) return { key, index: existing };
      let bytes: Uint8Array<ArrayBuffer>;

      if (!manifest && !import.meta.env.DEV) {
        const asset = await this.env.ASSETS.fetch(new URL(key, "https://docs.invalid"));
        if (!asset.ok) throw Error("Missing pinned release");
        bytes = new Uint8Array(await asset.arrayBuffer());
      } else {
        bytes = await buildPack(wasm, pkg, manifest);
      }
      const index = this.ctx.storage.transactionSync(() => this.store.import(key, bytes));
      return { key, index };
    });
  }

  async declarations(key: string, ids: string[]) {
    // A browser can open a static index before SQLite has imported its release.
    if (key.startsWith("/pinned/") && !this.store.has(key)) await this.index(key);
    return this.store.declarations(key, ids);
  }

  async index(key: string) {
    const existing = this.store.index(key);
    if (existing) return existing;
    const pin = site.pins.find(
      (p) => pinnedAsset(p, __EXTRACTOR__) + ".pack" === key && p.name === this.ctx.id.name,
    );
    if (pin) return (await this.open(pin, false)).index;
  }
}
