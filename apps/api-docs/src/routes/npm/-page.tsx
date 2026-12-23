import { env } from "cloudflare:workers";
import { createServerOnlyFn } from "@tanstack/react-start";
import { ClientOnly, Link } from "@tanstack/react-router";
import { use, useContext, useEffect, useState } from "react";
import { preload } from "react-dom";
import { pinnedAsset } from "@graindoc/reference/paths";
import { ReferencePage } from "@graindoc/reference/layout";
import { ReferenceSkeleton } from "@graindoc/reference/components/reference-skeleton";
import { provideRelease } from "@graindoc/reference/client/npm/release";
import { NpmPage } from "@graindoc/reference/client/npm/page";
import { useReexports } from "@graindoc/reference/client/preferences";
import { resolveDeclaration } from "@graindoc/reference/lib/declarations";
import { site } from "../../catalog";
import { PublishRelease } from "../../components/navigation";
import { resolveRelease } from "../open";
import { referenceFor } from "./-browser";
import { setCurrent, type Loaded } from "./-load";

export function Page(page: Loaded) {
  const { id, selected } = site.target(page.href);
  if (!id) throw Error("Unresolved reference");
  if (!page.data && !page.reference)
    return (
      <ClientOnly fallback={<ReferenceSkeleton id={id} selected={selected} />}>
        <NpmPage href={page.href} />
      </ClientOnly>
    );
  const wire = page.data?.wire;
  if (typeof window === "undefined" && wire?.key.startsWith("/pinned/"))
    preload(wire.key.replace(/\.pack$/, ".index"), { as: "fetch", crossOrigin: "anonymous" });
  return <Article {...page} />;
}

function Article({ href, data, reference }: Loaded) {
  const ref = reference ?? use(referenceFor(data!.wire));
  const { release, details } = ref;
  const { selected, pkg } = site.target(href);
  const { summary } = resolveDeclaration(release.view, selected);
  if (summary) use(release.view.symbol(summary.id));
  const showReexports = useReexports(false);
  const publish = useContext(PublishRelease);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    publish(release);
    const clear = provideRelease(ref);
    const reset = pkg && setCurrent(ref);
    setReady(true);
    return () => {
      publish(undefined);
      clear();
      reset?.();
    };
  }, [ref, publish, release, pkg]);
  return (
    <>
      <ReferencePage {...{ release, details, selected, showReexports }} />
      <footer
        hidden
        data-ready={ready}
        data-cache={data?.cache ?? "LOCAL"}
        data-render={data?.request}
        data-timing={data && JSON.stringify(data.timings)}
      />
    </>
  );
}

type Context = { location: { href: string } };
export const pageOptions = {
  gcTime: 0,
  pendingMs: Infinity,
  errorComponent: ReferenceError,
  ssr: ({ location }: Context) => !!site.target(location.href).id,
  beforeLoad: (context: Context) => {
    if (!site.target(context.location.href).id) return resolveRelease(context);
  },
  loaderDeps: ({ search }: { search: Record<string, unknown> }) => search,
  head: ({ loaderData }: { loaderData?: Loaded }) => {
    const { id, selected } = site.target(loaderData?.href ?? "/");
    const title = [selected.path.join("."), id?.name, "API Reference"].filter(Boolean).join(" · ");
    const description = loaderData?.data?.description;
    return { meta: description ? [{ title }, { name: "description", content: description }] : [{ title }] };
  },
  headers: ({ loaderData }: { loaderData?: Loaded }): Record<string, string> => {
    const data = loaderData?.data;
    if (!data?.found || data.cache === "BYPASS" || data.wire.fallback || data.wire.publishing)
      return { "Cache-Control": "private, no-store" };
    return {
      "X-Grain-Source": data.cache,
      "Cache-Control": data.wire.latest
        ? "public, max-age=0, s-maxage=300, stale-while-revalidate=300"
        : "public, max-age=0, s-maxage=31536000",
    };
  },
};

function ReferenceError() {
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
