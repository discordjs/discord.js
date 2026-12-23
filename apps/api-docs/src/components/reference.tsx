import { ClientOnly, useHydrated } from "@tanstack/react-router";
import type { Selection } from "@graindoc/reference/lib/types";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { preload } from "react-dom";
import { ReferencePage } from "@graindoc/reference/layout";
import { ReferenceSkeleton } from "@graindoc/reference/components/reference-skeleton";
import { provideRelease } from "@graindoc/reference/client/npm/release";
import { NpmPage } from "@graindoc/reference/client/npm/page";
import { useReexports } from "@graindoc/reference/client/preferences";
import { site } from "../catalog";
import { packageQuery } from "../data/packages";

export function Reference({
  href,
  snapshot,
  selected,
}: {
  href: string;
  snapshot: string;
  selected: Selection;
}) {
  const { data } = useSuspenseQuery(packageQuery(href, snapshot));
  const { release, details } = data.reference;
  const showReexports = useReexports(false);
  const ready = useHydrated();
  useEffect(() => provideRelease(data.reference), [data.reference]);
  if (import.meta.env.SSR && snapshot.startsWith("/pinned/"))
    preload(snapshot.replace(/\.pack$/, ".index"), { as: "fetch", crossOrigin: "anonymous" });

  return (
    <>
      <ReferencePage {...{ release, details, selected, showReexports }} />
      <footer hidden data-render={release.id.version} data-ready={ready} />
    </>
  );
}

export function ExternalPackage({ href }: { href: string }) {
  const { id, selected } = site.target(href);
  if (!id) throw Error("Unresolved reference");
  return (
    <ClientOnly fallback={<ReferenceSkeleton id={id} selected={selected} />}>
      <NpmPage href={href} />
    </ClientOnly>
  );
}
