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

export const { serveOverview, servePack } = adapter;

export function generate(href: string) {
  const { pkg, selected, latest } = site.requireRelease(href);
  return adapter.generate(pkg, selected, latest, getRequestUrl());
}
