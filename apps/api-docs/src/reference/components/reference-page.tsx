import { DocSection } from "../../docs-ui/index";
import { DocsLink } from "./docs-link";
import type { FragmentExport } from "@graindoc/crawler";
import type {
  Release,
  Selection,
  Details,
  PackageKey,
  ReferenceProps,
  PendingSymbol,
  RouteHref,
  NavigationRow,
} from "../lib/types.ts";
import { Suspense, use, useContext, useMemo } from "react";
import { ReferenceOptions } from "./reference-options";
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronRight, PackageOpen, Box } from "lucide-react";
import { packageHref } from "../lib/address.ts";
import { dependencyGroups, packageLinks } from "../lib/links.ts";
import { visibleExport, exportSource, packEntries, packNavigation, navigationItems, publicPath, rootExports, kindInfo } from "../lib/exports.ts";
import { resolveDeclaration } from "../lib/declarations.ts";
import { Implementations } from "./implementations";
import { crateImplementations } from "../lib/implementations.ts";
import { Declaration } from "./declaration";
import { ExportPagination, RouteLink, exportNavigation } from "./export-navigation";
import { CopyAction, Install, KindIcon, OnThisPage, SymbolRail } from "./docs-controls";
import { PackageHeading, PackageLinks, PackageActions } from "./package-tools";
import { MobileExports } from "./mobile-exports";
import { ReferenceContext } from "./reference-context";
import { DeclarationSkeleton } from "./reference-skeleton";
import { DocsProvider } from "../../docs-ui/index";
import { TypeLink, TypePreviews } from "./type-link";
import { Identifier } from "../../docs-ui/index";

export function ReferencePage({
  release,
  showReexports,
  selected,
  details,
}: {
  release: Release;
  showReexports: boolean;
  selected: Selection;
  details: Details;
}) {
  const { id, view } = release;
  const { entryPoints, entryPoint, matches, summary, activePath, candidates } = resolveDeclaration(
    view,
    selected,
  );
  const { search } = selected;
  const registry = view.meta.extensions?.registry as { declarations?: PackageKey; simplified?:boolean } | undefined;
  const types = registry?.declarations;
  const { dependencies, hrefFor } = useMemo(() => {
    const links = packageLinks(release, entryPoint);
    if (release.id.ecosystem === "pypi") {
      for (const name of details.dependencies ?? [])
        links.dependencies.push({ from: release.id, to: { ecosystem: "pypi", name, version: "latest" }, alias: name });
    }
    return links;
  }, [release, entryPoint, details.dependencies]);
  const declaration = summary ? view.symbol(summary.id) : undefined;
  const members = declaration && activePath.length ? view.children(activePath, { entryPoint }) : [];
  const roots = rootExports(view, entryPoint);
  const result = exportNavigation(view, entryPoint, search, selected.page, selected.kind, roots, showReexports);
  const points = packEntries(entryPoints);
  const overview = packageHref(id, { entryPoint });
  const path = publicPath(activePath, summary?.name);
  const onOverview = !activePath.length && !selected.id;
  function href(entry: FragmentExport) {
    return entry.symbol
      ? packageHref(id, {
          entryPoint: entry.export.entry_point,
          path: entry.export.path,
          id: entry.symbol.id,
        })
      : hrefFor(entry.export.target);
  }
  // Simple, unique roots already identify their declaration. Share the same
  // URL and page cache with direct ?symbol= links. Keep IDs for ambiguous paths.
  const seen = new Set<string>();
  const ambiguous = new Set<string>();
  for (const item of roots) {
    const name = item.export.path.at(-1);
    if (!name) continue;
    if (seen.has(name)) ambiguous.add(name);
    seen.add(name);
  }
  function railHref(item: FragmentExport) {
    const parts = item.export.path;
    const name = parts.at(-1);
    if (item.symbol && name && !ambiguous.has(name) && name.length <= 256 &&
        (parts.length === 1 || (parts.length === 2 && parts[0] === "export="))) {
      return packageHref(id, { entryPoint: item.export.entry_point, path: [name] });
    }
    return href(item);
  }
  const hasReexports = roots.some(exportSource);
  const visible = hasReexports && !showReexports
    ? roots.filter(item => visibleExport(item))
    : roots;
  const entries = onOverview ? result.entries : matches.filter(item => showReexports || !exportSource(item));
  const count = onOverview ? result.count : entries.length;
  const rows = navigationItems(visible, railHref, summary, path);
  const rail = { packed: packNavigation(rows, overview), id, entryPoint, overview, onOverview, search };
  const variants = candidates.filter((item) => item.symbol?.kind === summary?.kind && item.symbol?.overload);
  return (
    <main id="main" className="reference">
      <DocsProvider view={view} hrefFor={hrefFor} language={view.meta.language} Link={DocsLink} TypeLink={TypeLink}>
      <TypePreviews key={overview}>
        <div className="reference-grid">
          <div className="package-sidebar">
            <PackageHeading {...{ id, details, points, entryPoint }}>
              <MobileExports selection={packageHref(id, selected)}>
                <div className="package-actions">
                  <PackageActions {...{ id, details, points, entryPoint }} />
                </div>
                <SymbolRail {...rail} mobile />
              </MobileExports>
            </PackageHeading>
            <div className="desktop-export-rail">
              <SymbolRail {...rail} />
            </div>
          </div>
          <div className="reference-content">
            <div className="article-toolbar">
              <nav className="breadcrumbs" aria-label="Declaration location">
                <span className="ancestor-package">
                  <Box aria-hidden="true" />
                  <DocsLink href={overview}>{id.name}</DocsLink>
                  <ChevronRight />
                </span>
                {summary && path.length === 1 && <KindIcon kind={summary.kind} />}
                {path.slice(0, -1).map((piece, i) => (
                  <span key={i}>
                    <DocsLink
                      href={packageHref(id, {
                        entryPoint,
                        path: activePath.slice(0, i + 1 + activePath.length - path.length),
                      })}
                    >
                      {piece}
                    </DocsLink>
                    <ChevronRight />
                  </span>
                ))}
                {summary && path.length === 1 && result.kinds.includes(summary.kind) ? (
                  <DocsLink
                    className="crumb-kind"
                    href={packageHref(id, { entryPoint, kind: summary.kind }) + "#exports"}
                  >
                    {kindInfo(summary.kind).plural}
                  </DocsLink>
                ) : (
                  <span>{summary ? kindInfo(summary.kind).plural : search ? "Search" : "Overview"}</span>
                )}
              </nav>
              {search ? <DocsLink href={overview}>Clear search</DocsLink> : <CopyAction label="Copy link" />}
            </div>
            {registry?.simplified && <p className="summary">Basic TypeScript view. Some type links and inherited members are unavailable.</p>}
            {declaration ? (
              // Reset declaration-specific controls inside the existing boundary so
              // React can keep the previous article visible while the next one loads.
              <Suspense fallback={<DeclarationSkeleton />}>
                <DeclarationContent
                  key={summary?.id}
                  {...{ declaration, members, view, hrefFor, href, variants }}
                />
                <AdjacentExports rows={rows} />
              </Suspense>
            ) : (
              <section>
                <div className="overview-heading">
                  <h2>{path.length ? path.at(-1) : search ? "Matching exports" : id.name}</h2>
                </div>
                {onOverview && !search && (
                  <>
                    {details.description && <p className="summary">{details.description}</p>}
                    <DocSection id="installation" title="Installation">
                      <Install id={id} />
                    </DocSection>
                  </>
                )}
                <DocSection
                  id="exports"
                  title={search ? "Results for “" + search + "”" : "Exports"}
                  count={count}
                >
                  {onOverview && result.kinds.length > 1 && (
                    <nav className="kind-filter" aria-label="Filter exports by kind">
                      {[undefined, ...result.kinds].map((kind) => (
                        <DocsLink
                          key={kind ?? "all"}
                          href={packageHref(id, { entryPoint, search, kind }) + "#exports"}
                          aria-current={selected.kind === kind ? "true" : undefined}
                        >
                          {kind ? kindInfo(kind).plural : "All"}
                        </DocsLink>
                      ))}
                    </nav>
                  )}
                  {count > 0 ? (
                    <DeclarationList
                      entries={entries}
                      href={href}
                      showPath={Boolean(search)}
                    />
                  ) : (
                    <div className="no-exports">
                      <PackageOpen />
                      <p>
                        {!showReexports && hasReexports
                          ? "Turn on Re-exports in the header to include declarations from dependencies."
                          : search
                          ? "No matching exports. Try a shorter symbol name."
                          : "No public declarations found here."}
                      </p>
                      <DocsLink href={overview}>Return to overview</DocsLink>
                    </div>
                  )}
                  {onOverview && <ExportPagination {...{ id, selected, entryPoint, result }} />}
                </DocSection>
              </section>
            )}
          </div>
          <aside className="reference-context" aria-label="Reference context">
            <OnThisPage />
            {!declaration && <PackageLinks details={details} types={types} />}
            <ReferenceContext {...{ declaration, hrefFor, view, showReexports }} groups={dependencyGroups(roots, dependencies)} />
          </aside>
        </div>
      </TypePreviews>
      </DocsProvider>
    </main>
  );
}

function AdjacentExports({ rows }: { rows: NavigationRow[] }) {
  const current = rows.find((row) => row.active === "page");
  if (!current) return null;
  const group = rows.filter((row) => row.kind === current.kind);
  if (group.length < 2) return null;
  const index = group.indexOf(current);
  const previous = group[index - 1];
  const next = group[index + 1];
  return (
    <nav className="adjacent-exports" aria-label={kindInfo(current.kind).plural}>
      {previous && (
        <DocsLink rel="prev" href={previous.href}>
          <span>
            <ArrowLeft /> Previous
          </span>
          <Identifier text={previous.label} />
        </DocsLink>
      )}
      {next && (
        <DocsLink rel="next" href={next.href}>
          <span>
            Next <ArrowRight />
          </span>
          <Identifier text={next.label} />
        </DocsLink>
      )}
    </nav>
  );
}

function DeclarationContent({
  declaration,
  members,
  view,
  hrefFor,
  href,
  variants,
}: ReferenceProps & {
  declaration: PendingSymbol;
  members: FragmentExport[];
  href: RouteHref;
  variants: FragmentExport[];
}) {
  const { MemberList } = useContext(ReferenceOptions);
  const symbol = use(declaration);
  if (!symbol) return <p>Declaration unavailable.</p>;
  const implementations = crateImplementations(symbol, { view, hrefFor });
  const listed = new Set(implementations.map((row) => row.id));
  const ordinary = members.filter((item) => !item.symbol || !listed.has(item.symbol.id));
  const compact = (
    <DocSection id="members" title="Members" count={ordinary.length}>
      <DeclarationList entries={ordinary} href={href} />
    </DocSection>
  );
  return (
    <>
      <Declaration {...{ symbol, view, hrefFor, variants, href }} />
      {implementations.length > 0 && <Implementations rows={implementations} />}
      {(ordinary.length > 0 || (MemberList && !!symbol.inherited_members?.length)) && (MemberList ? (
        <Suspense fallback={compact}>
          <MemberList entries={ordinary} owner={symbol} view={view} href={href} hrefFor={hrefFor} />
        </Suspense>
      ) : compact)}
    </>
  );
}

function DeclarationList({
  entries,
  href,
  showPath,
}: {
  entries: FragmentExport[];
  href: RouteHref;
  showPath?: boolean;
}) {
  return (
    <ul className="declaration-list">
      {entries.map((item, i) => {
        const destination = href(item);
        return (
          <li key={i}>
            <RouteLink {...{ item, href, showPath }} />
            {destination && (destination.startsWith("/") ? <ChevronRight /> : <ArrowUpRight />)}
          </li>
        );
      })}
    </ul>
  );
}
