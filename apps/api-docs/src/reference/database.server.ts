import { site } from "../catalog";
import { DurableObject, exports as worker } from "cloudflare:workers";
import { buildPack } from "@graindoc/reference/extract";
import { fetchManifest, type ReleaseManifest } from "@graindoc/reference/manifest";
import { pinnedAsset, type Pin } from "@graindoc/reference/paths";
import wasm from "@graindoc/reference/worker.wasm";
import { ReleaseStore } from "./storage";
import { createDatabase } from "@graindoc/crawler/aql";
import { inflate } from "@graindoc/reference/pack";
import { prepareIndex, type Reference } from "@graindoc/reference/release";
import { rendered, withDeclarations } from "./declarations";

const pins = site.pins.map((pin) => ({
  name: pin.name,
  version: pin.version,
  alias: pinnedAsset(pin, __EXTRACTOR__) + ".pack",
}));
const names = new Set(site.catalog.map((pkg) => pkg.name));

export const db = createDatabase({
  packages: [...names],
  ecosystem: "npm",
  language: "typescript",
  async releases(name) {
    const releases = await database(name).releases();
    return [...(pinsByName.get(name) ?? []), ...releases];
  },
  async load({ name, alias }) {
    return (await openReference(database(name), alias)).release.view;
  },
});
const pinsByName = Map.groupBy(pins, (pin) => pin.name);

export async function openPage(href: string) {
  const { pkg, latest, selected } = site.requireRelease(href);
  const started = Date.now();
  const store = database(pkg.name);
  const { key, index, cache } = await store.open(pkg, latest);
  const reference = await openReference(store, key, index);
  const { id, view } = reference.release;
  const wire = { name: id.name, version: id.version, key, latest };
  rendered.set(wire, Promise.resolve(reference));
  const page = { wire, cache, request: crypto.randomUUID(), timings: { open: Date.now() - started } };
  return { page, view, selected };
}

export function readIndex({ name, alias }: { name: string; alias: string }) {
  return database(name).index(alias);
}

function database(name: string) {
  if (!names.has(name)) throw Error("Unknown package");
  return worker.PackageDatabase.getByName(name);
}

// Reuse immutable navigation metadata only. Each request owns its AQL rows.
let recent: { owner: string; key: string; index: Reference } | undefined;
async function openReference(store: ReturnType<typeof database>, key: string, bytes?: ArrayBuffer) {
  const owner = store.id.toString();
  if (recent?.owner !== owner || recent.key !== key) {
    const data = bytes ?? (await store.index(key));
    if (!data) throw Error("Unknown release");
    const index = await prepareIndex(await inflate(new Uint8Array(data)));
    recent = { owner, key, index };
  }
  return withDeclarations(recent.index, (ids) => store.declarations(key, ids));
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
    if (index) return { key, index, cache: "SQLITE" };

    // Only a trusted route can import a release. Concurrent cold opens share the first commit.
    return this.ctx.blockConcurrencyWhile(async () => {
      const existing = this.store.index(key);
      if (existing) return { key, index: existing, cache: "SQLITE" };
      let bytes: Uint8Array<ArrayBuffer>;
      let cache: string;
      if (!manifest && !import.meta.env.DEV) {
        const asset = await this.env.ASSETS.fetch(new URL(key, "https://docs.invalid"));
        if (!asset.ok) throw Error("Missing pinned release");
        bytes = new Uint8Array(await asset.arrayBuffer());
        cache = "STATIC";
      } else {
        bytes = await buildPack(wasm, pkg, manifest);
        cache = "MISS";
      }
      const index = this.ctx.storage.transactionSync(() => this.store.import(key, bytes));
      return { key, index, cache };
    });
  }

  releases() {
    return this.store.keys().flatMap((alias) => {
      const [format, compiler, ...parts] = alias.split("/");
      if (format !== "v2" || compiler !== __EXTRACTOR__) return [];
      const coordinate = parts.slice(0, -2).join("/");
      const separator = coordinate.lastIndexOf("@");
      return [{ name: coordinate.slice(0, separator), version: coordinate.slice(separator + 1), alias }];
    });
  }

  declarations(key: string, ids: string[]) {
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
