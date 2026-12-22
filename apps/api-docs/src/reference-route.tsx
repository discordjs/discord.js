import { preload } from "react-dom";
import { packUrl } from "./catalog";
import { ClientOnly } from "@tanstack/react-router";

import { SearchSource } from "./symbol-search";
import { Suspense, use, useContext, useState, useEffect, memo } from "react";
import { target } from "./selection";
import { hydrateReference, type Reference } from "./release";
import { warmSibling } from "./pin-index";
import { local, downloadPack } from "./local";

import { ReferencePage } from "@graindoc/reference/components/reference-page";
import { ReferenceSkeleton } from "@graindoc/reference/components/reference-skeleton";
import { provideRelease } from "@graindoc/reference/client/npm/release";
import { NpmPage } from "@graindoc/reference/client/npm/page";
import { useReexports } from "@graindoc/reference/client/preferences";
import { resolveDeclaration } from "@graindoc/reference/lib/declarations";
import type { Selection } from "@graindoc/reference/lib/types";
import { ResolveRelease } from "./resolve";

import type { Loaded } from "./reference-loader";
export const referenceOptions = {
  gcTime: 0,
  headers: ({ loaderData }: { loaderData?: Loaded }) => {
    const headers: Record<string, string> = { "Cache-Control": "private, no-store" };
    if (loaderData?.stream) headers["X-Grain-Source"] = "STREAM";
    if (loaderData?.data?.found && loaderData.data.cache !== "BYPASS")
      headers["X-Grain-Source"] = loaderData.data.cache;
    return headers;
  },
  head: ({ loaderData }: { loaderData?: Loaded }) => {
    const { id, selected } = target(loaderData?.href ?? "/");
    return {
      meta: [{ title: [selected.path.join("."), id?.name, "API Reference"].filter(Boolean).join(" · ") }],
    };
  },
  pendingMs: Infinity,
  errorComponent: () => (
    <main className="docs-error">
      <h1>Couldn’t open this reference</h1>
      <button onClick={() => location.reload()}>Retry</button> · <a href="/explore">Explore packages</a>
    </main>
  ),
};
export function ReferenceRoute(props: Loaded) {
  if (!props.stream) return <Resolved {...props} />;
  return (
    <Suspense fallback={<ReferenceSkeleton />}>
      <Resolved {...props} />
    </Suspense>
  );
}
function Resolved({ href, stream, data, reference, browser }: Loaded) {
  if (stream) data = use(stream);
  if (typeof window === "undefined" && data && !data.wire.fallback)
    preload(packUrl(data.wire.name, data.wire.key), { as: "fetch", crossOrigin: "anonymous" });
  const { id, selected, pkg } = target(href);
  if (!id) return <ResolveRelease />;
  if (browser) return <BrowserReference reference={browser} selected={selected} />;
  if (!reference && (!pkg || !data))
    return (
      <ClientOnly fallback={<ReferenceSkeleton id={id} selected={selected} />}>
        <NpmPage />
      </ClientOnly>
    );
  const ref =
    reference ??
    use(
      hydrateReference(data!.wire, (name, key, publishing) => {
        const active = downloadPack(name, key, publishing);
        if (!import.meta.env.DEV && !local.current) warmSibling(name, data!.wire.version);
        return active;
      }),
    );
  return (
    <Article
      reference={ref}
      selected={selected}
      cache={data?.cache ?? "LOCAL"}
      render={data?.request}
      timing={data && JSON.stringify(data.timings)}
    />
  );
}
// Publishing readiness updates the footer. Avoid rebuilding the export rail
// and all declaration rows when the reference props are unchanged.
const ReferenceContent = memo(ReferencePage);

function Article({
  reference,
  selected,
  cache,
  render,
  timing,
}: {
  reference: Reference;
  selected: Selection;
  cache: string;
  render?: string;
  timing?: string;
}) {
  const { release, details } = reference;
  const publish = useContext(SearchSource);
  useEffect(() => {
    publish(release);
    return () => publish(undefined);
  }, [release, publish]);
  const { id, view } = release;
  const { summary } = resolveDeclaration(view, selected);
  if (summary) use(view.symbol(summary.id));
  const showReexports = useReexports(false);
  const [ready, setReady] = useState("");
  useEffect(() => {
    const clear = provideRelease(reference);
    local.current = { name: id.name, reference };
    setReady(id.name);
    return () => {
      clear();
      local.current = undefined;
    };
  }, [reference, id.name]);
  return (
    <>
      <ReferenceContent {...{ release, details, selected, showReexports }} />
      <footer
        hidden
        data-cache={cache}
        data-ready={ready === id.name}
        data-render={render}
        data-timing={timing}
      />
    </>
  );
}

function BrowserReference({ reference, selected }: { reference: Reference; selected: Selection }) {
  const showReexports = useReexports(false);
  return <ReferencePage {...reference} selected={selected} showReexports={showReexports} />;
}
