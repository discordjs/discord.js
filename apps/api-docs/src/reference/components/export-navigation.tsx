import { DocsLink } from "./docs-link";
import type { FragmentPackage, FragmentExport } from "@graindoc/crawler";
import type { EntryPoint } from "@graindoc/model";
import type { PackageKey, Selection, RouteHref } from "../lib/types.ts";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { packageHref } from "../lib/address.ts";
import { exportKind, exportSource, visibleExport, publicPath, rootExports } from "../lib/exports.ts";
import { Identifier } from "../../docs-ui/index";
import { DeclarationLink } from "./docs-controls";

type PageProps = { id: PackageKey; selected: Selection; entryPoint?: EntryPoint };
const pageSize = 46;

export function exportNavigation(
  view: FragmentPackage,
  entryPoint: EntryPoint | undefined,
  search: string,
  requestedPage: number,
  kind?: string,
  roots?: FragmentExport[],
  showReexports = false,
) {
  const candidates = search ? matchingExports(view, entryPoint, search) : roots ?? rootExports(view, entryPoint);
  const all = showReexports ? candidates : candidates.filter(item => visibleExport(item));
  const kinds = [
    ...new Set(all.map(exportKind).filter((kind) => kind !== undefined)),
  ].sort();
  const filtered = kind && (kind !== "re-export" || showReexports) ? all.filter(item => visibleExport(item, kind)) : all;
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(requestedPage, pages);
  return {
    kinds,
    count: filtered.length,
    page,
    pages,
    entries: filtered.slice((page - 1) * pageSize, page * pageSize),
  };
}

export function RouteLink({
  item,
  href,
  showPath = false,
}: {
  item: FragmentExport;
  href: RouteHref;
  showPath?: boolean;
}) {
  const path = publicPath(item.export.path, item.symbol?.name);
  const name = (showPath ? path.join(".") : path.at(-1)) || "Overview";
  const destination = href(item);
  const label = item.symbol?.overload ? `${name} (${item.symbol.overload})` : name;
  return (
    <DeclarationLink kind={exportKind(item)} href={destination}>
      <Identifier text={label} />
      {exportSource(item) && <small className="export-source"> Re-export from {exportSource(item)?.name}</small>}
    </DeclarationLink>
  );
}

export function ExportPagination({
  id,
  selected,
  entryPoint,
  result,
}: PageProps & { result: ReturnType<typeof exportNavigation> }) {
  if (result.pages < 2) return null;
  return (
    <nav className="pagination" aria-label="Export pages">
      <PageLink
        id={id}
        selected={selected}
        entryPoint={entryPoint}
        page={result.page - 1}
        available={result.page > 1}
        previous
      />
      <span>
        {result.page} / {result.pages}
      </span>
      <PageLink
        id={id}
        selected={selected}
        entryPoint={entryPoint}
        page={result.page + 1}
        available={result.page < result.pages}
      />
    </nav>
  );
}

function PageLink({
  id,
  selected,
  entryPoint,
  page,
  available,
  previous,
}: PageProps & { page: number; available: boolean; previous?: boolean }) {
  const Icon = previous ? ArrowLeft : ArrowRight;
  const label = previous ? "Previous exports page" : "Next exports page";
  return available ? (
    <DocsLink
      className="icon-button"
      href={packageHref(id, { ...selected, entryPoint, page }) + "#exports"}
      aria-label={label}
    >
      <Icon aria-hidden="true" />
    </DocsLink>
  ) : (
    <span className="icon-button disabled" aria-hidden="true">
      <Icon />
    </span>
  );
}

function matchingExports(view: FragmentPackage, entryPoint: EntryPoint | undefined, search: string) {
  const query = search.toLowerCase();
  const seen = new Set();
  const hits = [];
  for (const item of view.walk({ entryPoint })) {
    const parts = publicPath(item.export.path, item.symbol?.name);
    const path = parts.join(".");
    if (!path) continue;
    const full = path.toLowerCase();
    const leaf = parts.at(-1)?.toLowerCase() ?? "";
    const rank =
      full === query || leaf === query ? 0 : leaf.startsWith(query) ? 1 : full.includes(query) ? 2 : -1;
    if (rank < 0) continue;
    const key = JSON.stringify([path, item.symbol?.id ?? item.export.target]);
    if (seen.has(key)) continue;
    seen.add(key);
    hits.push({ item, path, rank });
  }
  return hits.sort((a, b) => a.rank - b.rank || a.path.localeCompare(b.path)).map((hit) => hit.item);
}
