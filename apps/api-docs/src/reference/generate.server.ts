import { eq, ne, select, symbols as s, Visibility } from "@graindoc/aql";
import { connect } from "@graindoc/crawler/aql";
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

export async function generate(href: string) {
  const { pkg, selected, latest } = site.requireRelease(href);
  const { data, view, symbolId } = await adapter.open(pkg, selected, latest, getRequestUrl());
  if (!symbolId) return data;

  const db = connect();
  db.attach(view);
  try {
    const row = await db.get(
      select({ docs: s.documentation })
        .from(s)
        .where(eq(s.id, symbolId), eq(s.visibility, Visibility.Public), ne(s.hidden, true)),
    );
    const description = row?.docs.summary.trim().replace(/\s+/g, " ").slice(0, 200);
    return description ? { ...data, description } : data;
  } finally {
    db.close();
  }
}
