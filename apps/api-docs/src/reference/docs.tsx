import { use } from "react";
import { preload } from "react-dom";
import { pinnedAsset } from "@graindoc/reference/paths";
import { snapshot } from "@graindoc/reference/release";
import { partUrl, referenceFor } from "./parts";
import { Link } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import {
  createTanStackStartAdapter,
  type Loaded,
  type ServerResult,
  referenceHeaders,
  validateReferenceHref,
} from "@graindoc/reference/tanstack-start";
import { site } from "../catalog";
import { decorate } from "../members/decorate";
import { generate } from "./generate.server";

const extract = createServerFn({ method: "GET" })
  .validator(validateReferenceHref)
  .handler(({ data }) => generate(data));

async function load(href: string): Promise<ServerResult> {
  if (typeof window === "undefined") return extract({ data: href });
  const { pkg, latest, selected } = site.requireRelease(href);
  const data = latest || import.meta.env.DEV ? await extract({ data: href }) : undefined;
  if (data?.wire.fallback) return data;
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
  if (typeof window === "undefined" && !wire.fallback)
    preload(partUrl(wire, "index"), { as: "fetch", crossOrigin: "anonymous" });
  return (
    <start.Page source="local" href={page.href} data={page.data} reference={use(referenceFor(wire))} />
  );
}
export const docs = { ...start, Page };

export function ReferenceError() {
  return (
    <main className="mx-auto my-[10vh] max-w-xl p-8">
      <h1 className="mb-4 text-2xl font-[650]">Couldn’t open this reference</h1>
      <button onClick={() => location.reload()}>Retry</button> · <Link to="/">API home</Link>
    </main>
  );
}

export const headers = referenceHeaders({
  latest: "public, max-age=0, s-maxage=300, stale-while-revalidate=300",
  pinned: "public, max-age=0, s-maxage=31536000",
});
