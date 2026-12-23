import { env } from "cloudflare:workers";
import { createServerOnlyFn } from "@tanstack/react-start";
import { use } from "react";
import { preload } from "react-dom";
import { pinnedAsset } from "@graindoc/reference/paths";
import { eq, Package, select } from "@graindoc/aql";
import { inflate } from "@graindoc/reference/pack";
import {
  snapshot,
  hydrateReference,
  prepareIndex,
  type Reference,
  type Snapshot,
} from "@graindoc/reference/release";
import { query } from "../../reference/aql";
import { declarationBatches, withDeclarations } from "../../reference/declarations";
import { Link } from "@tanstack/react-router";
import { getDeclarations, getIndex, getPage } from "./-functions";
import {
  createTanStackStartAdapter,
  type Loaded,
  type ServerResult,
  referenceHeaders,
} from "@graindoc/reference/tanstack-start";
import { site } from "../../catalog";
import { decorate } from "../../reference/client-notes";

async function load(href: string): Promise<ServerResult> {
  if (typeof window === "undefined") return getPage({ data: href });
  const { pkg, latest, selected } = site.requireRelease(href);
  const data = latest || import.meta.env.DEV ? await getPage({ data: href }) : undefined;
  const wire = data?.wire ?? {
    name: pkg.name,
    version: pkg.version,
    key: pinnedAsset(pkg, __EXTRACTOR__) + ".pack",
  };
  const reference = await referenceFor(wire);
  return {
    ...(data ?? { cache: "STATIC", request: href, timings: {} }),
    ...(await snapshot(reference, selected, wire.key)),
  };
}

const start = createTanStackStartAdapter({
  site,
  streamAfterMs: false,
  compiler: __EXTRACTOR__,
  // Route pins through our index loader too. The built-in pin loader downloads whole packs.
  development: true,
  extract: load,
  decorate,
});

function Page(page: Loaded) {
  if (page.source !== "server") return <start.Page {...page} />;
  const { wire } = page.data;
  if (typeof window === "undefined" && wire.key.startsWith("/pinned/"))
    preload(wire.key.replace(/\.pack$/, ".index"), { as: "fetch", crossOrigin: "anonymous" });
  return (
    <start.Page source="local" href={page.href} data={page.data} reference={use(referenceFor(wire))} />
  );
}

function ReferenceError() {
  return (
    <main className="mx-auto my-[10vh] max-w-xl p-8">
      <h1 className="mb-4 text-2xl font-[650]">Couldn’t open this reference</h1>
      <button onClick={() => location.reload()}>Retry</button> · <Link to="/">API home</Link>
    </main>
  );
}

const headers = referenceHeaders({
  latest: "public, max-age=0, s-maxage=300, stale-while-revalidate=300",
  pinned: "public, max-age=0, s-maxage=31536000",
});

export const serveOverview = createServerOnlyFn(async (request: Request) => {
  const url = new URL(request.url);
  if (import.meta.env.DEV || url.search || !request.headers.get("Accept")?.includes("text/html")) return;
  if (["Authorization", "Cookie", "Range", "X-TSR-ServerFn", "Upgrade"].some((h) => request.headers.has(h)))
    return;
  const pin = site.pinnedPackage(url.pathname);
  if (!pin) return;
  const asset = await env.ASSETS.fetch(new URL(pinnedAsset(pin, __EXTRACTOR__) + ".html", url));
  if (!asset.ok) return;
  const headers = new Headers(asset.headers);
  headers.set("X-Grain-HTML", "STATIC");
  return new Response(asset.body, { headers });
});

export const docs = {
  Navigation: start.Navigation,
  Page,
  homeOptions: { ...start.homeOptions, headers, errorComponent: ReferenceError },
  routeOptions: { ...start.routeOptions, headers, errorComponent: ReferenceError },
};

async function openInBrowser(wire: Snapshot) {
  const { name, key, version } = wire;
  if (!version) throw Error("Missing package version");
  const response =
    key.startsWith("/pinned/") && !import.meta.env.DEV
      ? await fetch(key.replace(/\.pack$/, ".index"))
      : await getIndex({ data: { name, key } });
  if (!response.ok) throw Error("Missing package index");
  const index = await prepareIndex(await inflate(new Uint8Array(await response.arrayBuffer())));
  const pkg = await query(index.release.view, (db) =>
    db.get(select(Package).where(eq(Package.name, name), eq(Package.version, version))),
  );
  if (!pkg) throw Error("Unexpected package version");
  const ref = withDeclarations(index, async (ids) => {
    const requests = declarationBatches(ids).map((batch) =>
      getDeclarations({ data: { name, key, ids: batch } }),
    );
    return (await Promise.all(requests)).flat();
  });
  if (wire.latest) ref.latestUntil = Date.now() + 300_000;
  return ref;
}

// Keep the current and previous release available for version switches.
const recent = new Map<string, { key: string; pending: Promise<Reference> }>();
function referenceFor(wire: Snapshot) {
  if (typeof window === "undefined")
    return hydrateReference(
      wire,
      () => {
        throw Error("Missing server reference");
      },
      decorate,
    );
  // An exact link can reuse latest at that version. A new integrity key always wins.
  const id = wire.name + "@" + wire.version;
  const existing = recent.get(id);
  recent.delete(id);
  if (existing && (existing.key === wire.key || wire.key.startsWith("/pinned/"))) {
    recent.set(id, existing);
    return existing.pending;
  }
  if (recent.size >= 2) recent.delete(recent.keys().next().value!);
  const pending = openInBrowser(wire);
  recent.set(id, { key: wire.key, pending });
  pending.catch(() => {
    if (recent.get(id)?.pending === pending) recent.delete(id);
  });
  return pending;
}
