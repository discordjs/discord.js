import { DocsLink } from "./docs-link";
import type { Symbol } from "@graindoc/model";
import type { PendingSymbol, Dependency, HrefFor } from "../lib/types.ts";
import { KindIcon } from "./docs-controls";
import { TypeLink } from "./type-link";
import type { FragmentPackage } from "@graindoc/crawler";
import { ReferenceOptions } from "./reference-options";
import { Suspense, use, useContext } from "react";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { packageHref } from "../lib/address.ts";
import { Identifier } from "../../docs-ui/index";
import { ReferenceTypesSkeleton } from "./reference-skeleton";

export function ReferenceContext({
  declaration,
  groups,
  showReexports,
  hrefFor,
  view,
}: {
  view: FragmentPackage;
  declaration?: PendingSymbol;
  showReexports: boolean;
  groups: { reexports: Dependency[]; other: Dependency[] };
  hrefFor: HrefFor;
}) {
  if (!declaration && !groups.reexports.length && !groups.other.length) return null;
  return (
    <>
      {declaration ? (
        <Suspense fallback={<ReferenceTypesSkeleton />}>
          <ReferencedTypes view={view} declaration={declaration} hrefFor={hrefFor} />
        </Suspense>
      ) : null}
      {showReexports && <DependencyList title="Re-exports from" dependencies={groups.reexports} />}
      <DependencyList
        title={
          groups.reexports.length && showReexports
            ? "Other dependencies"
            : view.meta.language === "python"
              ? "Declared dependencies"
              : "Dependencies"
        }
        dependencies={groups.other}
      />
    </>
  );
}

function ReferencedTypes({
  declaration,
  hrefFor,
  view,
}: {
  view: FragmentPackage;
  declaration: PendingSymbol;
  hrefFor: HrefFor;
}) {
  const types = referencedTypes(use(declaration), hrefFor, view);
  const { distinguishSources } = useContext(ReferenceOptions);
  if (!types.length) return null;
  const seen = new Set<string>();
  const repeated = new Set<string>();
  if (distinguishSources) {
    for (const type of types) {
      const key = JSON.stringify([type.package, type.spelling]);
      if (seen.has(key)) repeated.add(key);
      seen.add(key);
    }
  }
  return (
    <section>
      <h2 className="rail-title">Referenced types</h2>
      <ul className="context-list">
        {types.map((type) => (
          <li key={type.href}>
            <TypeLink href={type.href}>
              <KindIcon kind={type.kind} />
              <span>
                <code>
                  <Identifier text={type.spelling} />
                </code>
                {type.package && (
                  <small>
                    {repeated.has(JSON.stringify([type.package, type.spelling]))
                      ? (type.href.match(/\/([^/?#]+\.d\.ts)(?:[?#]|$)/)?.[1] ?? type.package)
                      : type.package}
                  </small>
                )}
              </span>
            </TypeLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

function referencedTypes(declaration: Symbol | undefined, hrefFor: HrefFor, view: FragmentPackage) {
  const types = new Map<string, { href: string; spelling: string; package?: string; kind?: string }>();
  for (const link of declaration?.signature.excerpt_references ?? []) {
    const href = hrefFor(link.reference);
    if (!href || types.has(href)) continue;
    const pkg = link.reference.package;
    types.set(href, {
      href,
      kind: link.reference.target ? view.summary(link.reference.target)?.kind : undefined,
      spelling: link.spelling,
      package: pkg?.name,
    });
  }
  return [...types.values()];
}

function DependencyList({ title, dependencies }: { title: string; dependencies: Dependency[] }) {
  const { foldDependencies } = useContext(ReferenceOptions);
  if (!dependencies.length) return null;
  const list = (
    <ul className="context-list">
      {dependencies.map((edge) => (
        <li key={`${edge.alias}@${edge.to.version}`}>
          <DocsLink href={packageHref(edge.to)}>
            <span>
              <code>{edge.alias}</code>
              {edge.to.version === "latest" ? null : <small>{edge.to.version}</small>}
            </span>
            <ArrowUpRight aria-hidden="true" />
          </DocsLink>
        </li>
      ))}
    </ul>
  );
  return (
    <section>
      {foldDependencies ? (
        <details className="dependency-list">
          <summary>
            {title}
            <span>{dependencies.length}</span>
            <ChevronDown aria-hidden="true" />
          </summary>
          {list}
        </details>
      ) : (
        <>
          <h2 className="rail-title">{title}</h2>
          {list}
        </>
      )}
    </section>
  );
}
