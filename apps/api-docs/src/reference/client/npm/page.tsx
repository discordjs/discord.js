"use client";
import { Suspense, use, useLayoutEffect, ViewTransition } from "react";
import { useLocation } from "react-router";
import { npmTarget } from "./target";
import { ReferencePage } from "../../components/reference-page";
import { ReferenceSkeleton } from "../../components/reference-skeleton";
import { PackageHeading } from "../../components/package-tools";
import { npmPage } from "./release";
import { useReexports } from "../preferences";
import type { PackageId } from "@graindoc/model";
import type { Selection } from "../../lib/types";

export function NpmPage() {
  const { pathname, search } = useLocation();
  const { id, selected } = npmTarget({ pathname, search });
  useLayoutEffect(() => {
    if (id)
      document.title = [selected.path.at(-1), id.name + "@" + id.version, "Graindoc"]
        .filter(Boolean)
        .join(" · ");
  }, [pathname, search]);
  if (!id) return <ReferenceSkeleton />;
  return (
    <Suspense key={pathname} fallback={<ReferenceSkeleton id={id} selected={selected} />}>
      <ViewTransition default="none" enter="grain-reveal">
        <PackageView id={id} selected={selected} />
      </ViewTransition>
    </Suspense>
  );
}
function PackageView({ id, selected }: { id: PackageId; selected: Selection }) {
  const showReexports = useReexports(false);
  const { release, details, message } = use(npmPage(id, selected.entryPoint));
  if (!release)
    return (
      <main id="main" className="reference">
        <PackageHeading id={id} details={details} />
        <section className="registry-only">
          <h2>Package overview</h2>
          <p>{details.description}</p>
          <p role="status">{message}</p>
          <button onClick={() => location.reload()}>Retry</button>
        </section>
      </main>
    );
  return <ReferencePage {...{ release, details, selected, showReexports }} />;
}
