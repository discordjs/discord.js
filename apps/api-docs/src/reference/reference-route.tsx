import { decorate } from "../members/decorate";
import { preload } from "react-dom";
import { packUrl } from "../catalog";
import { ClientOnly, Link } from "@tanstack/react-router";

import { SearchSource } from "../search/symbol-search";
import { Suspense, use, useContext, useState, useEffect, memo } from "react";
import { target } from "./selection";
import { hydrateReference, type Reference } from "@graindoc/reference/release";
import { warmSibling } from "./pin-index";
import { local, downloadPack } from "./local";

import {
  ReferenceRoot,
  ReferenceGrid,
  ReferenceSidebar,
  ReferenceHeader,
  ReferenceNavigation,
  ReferenceContent,
  ReferenceToolbar,
  ReferenceBody,
  ReferenceOutline,
  type ReferencePageProps,
} from "@graindoc/reference/layout";
import { ReferenceSkeleton } from "@graindoc/reference/components/reference-skeleton";
import { provideRelease } from "@graindoc/reference/client/npm/release";
import { NpmPage } from "@graindoc/reference/client/npm/page";
import { useReexports } from "@graindoc/reference/client/preferences";
import { resolveDeclaration } from "@graindoc/reference/lib/declarations";
import type { Selection } from "@graindoc/reference/lib/types";

import type { Loaded, ServerResult } from "./reference-loader";
export const referenceOptions = {
  gcTime: 0,
  headers: ({ loaderData }: { loaderData?: Loaded }) => {
    const headers: Record<string, string> = { "Cache-Control": "private, no-store" };
    if (loaderData?.source === "stream") headers["X-Grain-Source"] = "STREAM";
    if (loaderData?.source === "server") {
      const { found, cache } = loaderData.data;
      if (found && cache !== "BYPASS") headers["X-Grain-Source"] = cache;
    }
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
    <main className="mx-auto my-[10vh] max-w-xl p-8">
      <h1 className="mb-4 text-2xl font-[650]">Couldn’t open this reference</h1>
      <button onClick={() => location.reload()}>Retry</button> · <Link to="/">API home</Link>
    </main>
  ),
};

export function ReferenceRoute(page: Loaded) {
  const { id, selected } = target(page.href);
  if (!id) throw Error("Unresolved reference");

  switch (page.source) {
    case "client":
      return (
        <ClientOnly fallback={<ReferenceSkeleton id={id} selected={selected} />}>
          <NpmPage />
        </ClientOnly>
      );
    case "dependency":
      return <BrowserReference reference={page.reference} selected={selected} />;
    case "local":
      return <Article reference={page.reference} selected={selected} result={page.data} />;
    case "server":
      return <ServerArticle result={page.data} selected={selected} />;
    case "stream":
      return (
        <Suspense fallback={<ReferenceSkeleton />}>
          <ServerArticle result={page.stream} selected={selected} />
        </Suspense>
      );
  }
}

function ServerArticle({
  result,
  selected,
}: {
  result: ServerResult | Promise<ServerResult>;
  selected: Selection;
}) {
  const data = "wire" in result ? result : use(result);
  const { wire } = data;
  if (typeof window === "undefined" && !wire.fallback) {
    preload(packUrl(wire.name, wire.key), { as: "fetch", crossOrigin: "anonymous" });
  }
  const hydrated = use(
    hydrateReference(
      wire,
      (name, key, publishing) => {
        const active = downloadPack(name, key, publishing);
        if (!import.meta.env.DEV && !local.current) warmSibling(name, wire.version);
        return active;
      },
      decorate,
    ),
  );
  return <Article reference={hydrated} selected={selected} result={data} />;
}

// Publishing readiness updates the footer. Avoid rebuilding the export rail
// and all declaration rows when the reference props are unchanged.
const ApiReference = memo(function ApiReference(props: ReferencePageProps) {
  const publish = useContext(SearchSource);
  useEffect(() => {
    publish(props.release);
    return () => publish(undefined);
  }, [props.release, publish]);
  return (
    <ReferenceRoot {...props}>
      <ReferenceGrid>
        <ReferenceSidebar>
          <ReferenceHeader />
          <ReferenceNavigation />
        </ReferenceSidebar>
        <ReferenceContent>
          <ReferenceToolbar />
          <ReferenceBody />
        </ReferenceContent>
        <ReferenceOutline />
      </ReferenceGrid>
    </ReferenceRoot>
  );
});

function Article({
  reference,
  selected,
  result,
}: {
  reference: Reference;
  selected: Selection;
  result?: ServerResult;
}) {
  const { release, details } = reference;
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
      <ApiReference {...{ release, details, selected, showReexports }} />
      <footer
        hidden
        data-cache={result?.cache ?? "LOCAL"}
        data-ready={ready === id.name}
        data-render={result?.request}
        data-timing={result && JSON.stringify(result.timings)}
      />
    </>
  );
}

function BrowserReference({ reference, selected }: { reference: Reference; selected: Selection }) {
  const showReexports = useReexports(false);
  return <ApiReference {...reference} selected={selected} showReexports={showReexports} />;
}
