import { ClientOnly, Link, useHydrated } from "@tanstack/react-router";
import type { Selection } from "@graindoc/reference/lib/types";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, type ReactNode } from "react";
import { preload } from "react-dom";
import {
  ReferenceRoot,
  ReferenceGrid,
  ReferenceContent,
  ReferenceToolbar,
  ReferenceSidebar,
  ReferenceOutline,
} from "@graindoc/reference/layout";
import { ReferenceSkeleton } from "@graindoc/reference/components/reference-skeleton";
import { provideRelease } from "@graindoc/reference/client/npm/release";
import { NpmPage } from "@graindoc/reference/client/npm/page";
import { useReexports } from "@graindoc/reference/client/preferences";
import { site } from "../../catalog";
import { releaseQuery } from "./-release";

export function PackageLayout({
  href,
  releaseKey,
  selected,
  children,
}: {
  href: string;
  releaseKey: string;
  selected: Selection;
  children: ReactNode;
}) {
  const { data } = useSuspenseQuery(releaseQuery(href, releaseKey));
  const { release, details } = data.reference;
  const showReexports = useReexports(false);
  const ready = useHydrated();
  useEffect(() => provideRelease(data.reference), [data.reference]);
  if (import.meta.env.SSR && releaseKey.startsWith("/pinned/"))
    preload(releaseKey.replace(/\.pack$/, ".index"), { as: "fetch", crossOrigin: "anonymous" });

  return (
    <>
      <ReferenceRoot {...{ release, details, selected, showReexports }}>
        <ReferenceGrid>
          <ReferenceSidebar />
          <ReferenceContent>
            <ReferenceToolbar />
            {children}
          </ReferenceContent>
          <ReferenceOutline />
        </ReferenceGrid>
      </ReferenceRoot>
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

export function ReferenceError() {
  return (
    <main className="mx-auto my-[10vh] max-w-xl p-8">
      <h1 className="mb-4 text-2xl font-[650]">Couldn’t open this reference</h1>
      <button onClick={() => location.reload()}>Retry</button> · <Link to="/">API home</Link>
    </main>
  );
}
