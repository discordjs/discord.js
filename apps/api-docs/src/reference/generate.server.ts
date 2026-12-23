import { openPack, type Pack } from "@graindoc/reference/pack";
import { pinnedAsset } from "@graindoc/reference/paths";
import { descriptionFor } from "./queries";
import { createCloudflareAdapter } from "@graindoc/reference/cloudflare";
import wasm from "@graindoc/reference/worker.wasm";
import { getRequestUrl } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";
import { site } from "../catalog";
import { decorate } from "../members/decorate";

const adapter = createCloudflareAdapter({
  ...site,
  decorate,
  wasm,
  compiler: __EXTRACTOR__,
  bucket: env.DOCS,
  assets: import.meta.env.DEV ? undefined : env.ASSETS,
});

export const { serveOverview } = adapter;

// Reuse only completed immutable bytes. Worker requests cannot share an in-flight R2 body.
let lastPack: { name: string; key: string; pack: Pack } | undefined;
async function readPack(name: string, key: string, request: Request) {
  if (lastPack?.name === name && lastPack.key === key) return lastPack.pack;
  const pinned = site.pins.find(
    (pin) => pin.name === name && pinnedAsset(pin, __EXTRACTOR__) + ".pack" === key,
  );
  const response = pinned
    ? await env.ASSETS.fetch(new URL(pinnedAsset(pinned, __EXTRACTOR__) + ".pack", request.url))
    : await adapter.servePack(name, request);
  if (!response.ok) return;
  const pack = openPack(new Uint8Array(await response.arrayBuffer()));
  if (pack.index.buffer.byteLength <= 4 * 1024 * 1024) lastPack = { name, key, pack };
  return pack;
}

export async function servePack(name: string, request: Request) {
  const params = new URL(request.url).searchParams;
  const part = params.get("part");
  if (part === null) return adapter.servePack(name, request);
  const missing = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  if (part !== "index" && !/^(0|[1-9]\d{0,5})$/.test(part)) return missing();

  const key = params.get("v");
  if (!key) return missing();
  const pack = await readPack(name, key, request);
  if (!pack) return missing();
  try {
    return new Response(part === "index" ? pack.index : pack.block(Number(part)), {
      headers: {
        "Content-Type": "application/octet-stream",
        "Cache-Control": "public,max-age=31536000,immutable",
      },
    });
  } catch {
    return missing();
  }
}

export async function generate(href: string) {
  const { pkg, selected, latest } = site.requireRelease(href);
  const { data, view, symbolId } = await adapter.open(pkg, selected, latest, getRequestUrl());
  if (!symbolId) return data;

  const description = await descriptionFor(view, symbolId);
  return description ? { ...data, description } : data;
}
