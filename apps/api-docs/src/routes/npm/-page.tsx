import { env } from "cloudflare:workers";
import { createServerOnlyFn } from "@tanstack/react-start";
import { ClientOnly, Link, useHydrated } from "@tanstack/react-router";
import { useEffect } from "react";
import { preload } from "react-dom";
import { pinnedAsset } from "@graindoc/reference/paths";
import { ReferencePage } from "@graindoc/reference/layout";
import { ReferenceSkeleton } from "@graindoc/reference/components/reference-skeleton";
import { provideRelease } from "@graindoc/reference/client/npm/release";
import { NpmPage } from "@graindoc/reference/client/npm/page";
import { useReexports } from "@graindoc/reference/client/preferences";
import { site } from "../../catalog";
import { type QueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { query, declarationMetadata } from "../../reference/aql";
import { releaseQuery } from "./-release";

export async function loader({
  location,
  context,
}: {
  location: { pathname: string; href: string };
  context: { queryClient: QueryClient };
}) {
  const href = location.pathname === "/" ? site.homeReference : location.href;
  const { pkg, selected, latest } = site.target(href);
  if (!pkg) return { href };

  const { key, reference } = await context.queryClient.fetchQuery({
    ...releaseQuery(href),
    staleTime: latest ? 300_000 : Infinity,
  });
  if (!selected.path.length) return { href, key, latest, found: true };

  const row = await query(reference.release.view, (db) => db.get(declarationMetadata(selected)));
  const description = row?.right.docs.summary.trim().replace(/\s+/g, " ").slice(0, 200);
  return { href, key, latest, found: !!row, description };
}

type Loaded = Awaited<ReturnType<typeof loader>>;

export function Page({ page }: { page: Loaded }) {
  const { id, selected } = site.target(page.href);
  if (!id) throw Error("Unresolved reference");
  if (!page.key)
    return (
      <ClientOnly fallback={<ReferenceSkeleton id={id} selected={selected} />}>
        <NpmPage href={page.href} />
      </ClientOnly>
    );
  if (import.meta.env.SSR && page.key.startsWith("/pinned/"))
    preload(page.key.replace(/\.pack$/, ".index"), { as: "fetch", crossOrigin: "anonymous" });
  return <Article href={page.href} renderedKey={page.key} />;
}

function Article({ href, renderedKey }: { href: string; renderedKey: string }) {
  const { data } = useSuspenseQuery(releaseQuery(href, renderedKey));
  const { release, details } = data.reference;
  const { selected } = site.target(href);
  const showReexports = useReexports(false);
  const ready = useHydrated();
  useEffect(() => provideRelease(data.reference), [data.reference]);

  return (
    <>
      <ReferencePage {...{ release, details, selected, showReexports }} />
      <footer hidden data-render={release.id.version} data-ready={ready} />
    </>
  );
}

export function pageHead({ loaderData }: { loaderData?: Loaded }) {
  const { id, selected } = site.target(loaderData?.href ?? "/");
  const title = [selected.path.join("."), id?.name, "API Reference"].filter(Boolean).join(" · ");
  const description = loaderData?.description;
  return { meta: description ? [{ title }, { name: "description", content: description }] : [{ title }] };
}

export function cacheHeaders({ loaderData: data }: { loaderData?: Loaded }): Record<string, string> {
  if (!data?.found) return { "Cache-Control": "private, no-store" };
  return {
    "Cache-Control": data.latest
      ? "public, max-age=0, s-maxage=300, stale-while-revalidate=300"
      : "public, max-age=0, s-maxage=31536000",
  };
}

export function ReferenceError() {
  return (
    <main className="mx-auto my-[10vh] max-w-xl p-8">
      <h1 className="mb-4 text-2xl font-[650]">Couldn’t open this reference</h1>
      <button onClick={() => location.reload()}>Retry</button> · <Link to="/">API home</Link>
    </main>
  );
}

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
