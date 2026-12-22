import { createCloudflareAdapter } from "@graindoc/reference/cloudflare";
import wasm from "@graindoc/reference/worker.wasm";
import { getRequestUrl } from "@tanstack/react-start/server";
import { env, waitUntil } from "cloudflare:workers";
import type { Selection } from "@graindoc/reference/lib/types";
import { catalog, pinnedPackage, type Pin } from "./catalog";
import { latestPackage } from "./latest";
import { decorate } from "./decorate";

const adapter = createCloudflareAdapter({
  catalog,
  latestPackage,
  pinnedPackage,
  decorate,
  wasm,
  compiler: __EXTRACTOR__,
  build: __HTML_BUILD__,
  bucket: env.DOCS,
  assets: import.meta.env.DEV ? undefined : env.ASSETS,
  caches,
  waitUntil,
});

export const { handle, servePack } = adapter;
export function generate(pkg: Pin, selected: Selection, latest: boolean) {
  return adapter.generate(pkg, selected, latest, getRequestUrl());
}
