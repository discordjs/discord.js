import { inflate } from "@graindoc/reference/pack";
import { pinnedAsset } from "@graindoc/reference/paths";
import { openSelection, prepareIndex } from "@graindoc/reference/release";
import { createCloudflareAdapter } from "@graindoc/reference/cloudflare";
import wasm from "@graindoc/reference/worker.wasm";
import { env, exports as worker } from "cloudflare:workers";
import { site } from "../catalog";
import { withDeclarations } from "./selection";
import { descriptionFor } from "./queries";

const databases = worker.PackageDatabase;

// Keep old full-pack URLs working for clients running the previous deployment.
const legacy = createCloudflareAdapter({
  ...site,
  wasm,
  compiler: __EXTRACTOR__,
  bucket: env.DOCS,
  assets: import.meta.env.DEV ? undefined : env.ASSETS,
});
export const { serveOverview } = legacy;

export async function servePack(name: string, request: Request) {
  const params = new URL(request.url).searchParams;
  const part = params.get("part");
  if (part === null) return legacy.servePack(name, request);
  const missing = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  const key = params.get("v");
  if (!key || key.length > 512 || !site.catalog.some((p) => p.name === name)) return missing();
  if (part !== "index" && !/^(0|[1-9]\d{0,5})$/.test(part)) return missing();
  const db = databases.getByName(name);
  const target = part === "index" ? part : Number(part);
  let bytes = await db.part(key, target);
  if (!bytes && key.startsWith("/pinned/")) {
    const pin = site.pins.find((p) => p.name === name && pinnedAsset(p, __EXTRACTOR__) + ".pack" === key);
    if (!pin) return missing();
    await db.open(pin, false);
    bytes = await db.part(key, target);
  }
  if (!bytes) return missing();
  return new Response(bytes, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Cache-Control": "public,max-age=31536000,immutable",
    },
  });
}

export async function generate(href: string) {
  const { pkg, selected, latest } = site.requireRelease(href);
  const db = databases.getByName(pkg.name);
  const started = Date.now();
  const { index, key, cache } = await db.open(pkg, latest);
  const reference = withDeclarations(await prepareIndex(await inflate(new Uint8Array(index))), (ids) =>
    db.declarations(key, ids),
  );
  const { data, view, symbolId } = await openSelection(reference, selected, key);
  data.wire.latest = latest;
  const description = symbolId ? await descriptionFor(view, symbolId) : undefined;
  return {
    ...data,
    description,
    cache,
    request: crypto.randomUUID(),
    timings: { open: Date.now() - started },
  };
}
