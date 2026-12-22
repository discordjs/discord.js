import type { EntryPoint } from "@graindoc/model";
import type { FragmentPackage } from "@graindoc/crawler";
import type { Selection, Query } from "./types.ts";
import { docsRegistry, fromSegments, exactVersion, selection } from "./address.ts";

export function lookupPath(view: FragmentPackage, path: string[], entryPoint?: EntryPoint) {
  if (!path.length) return [];
  const entries = view.lookup(path, { entryPoint });
  return entries.length || path[0] === "export="
    ? entries
    : view.lookup(["export=", ...path], { entryPoint });
}

// Use the same routing rules for the full reference and inline previews.
export function resolveDeclaration(view: FragmentPackage, selected: Selection) {
  const available = view.entryPoints();
  const registry = view.meta?.extensions?.registry as { entry_points?: EntryPoint[] } | undefined;
  const advertised = registry?.entry_points;
  const entryPoints = advertised?.length
    ? [...advertised, ...available.filter(point => !advertised.some(other => other.path === point.path))]
    : available;
  const entryPoint =
    selected.entryPoint ??
    (available.some((p) => p.path === "." && !p.conditions?.length) ? undefined : available[0]);
  const { path, kind, overload } = selected;
  const candidates = lookupPath(view, path, entryPoint);
  const exact = candidates.filter(
    (item) => (!kind || item.symbol?.kind === kind) && (!overload || item.symbol?.overload === overload),
  );
  const matches = exact.length ? exact : candidates;
  // A collision in a sibling module can qualify an ID in the full build.
  // A stale ID must never override the explicit entry and path in the URL.
  const byId = selected.id ? view.summary(selected.id) : undefined;
  const summary =
    (byId && (!selected.entryPoint || !candidates.length || candidates.some(item => item.symbol?.id === byId.id))
      ? byId : undefined) ??
    (matches.length === 1 ||
    (matches.length &&
      matches.every((item) => item.symbol?.overload && item.symbol.kind === matches[0].symbol?.kind))
      ? matches[0].symbol
      : undefined);
  const activePath =
    candidates[0]?.export.path ??
    (path.length
      ? path
      : summary
        ? (view.exportsOf(summary.id, { entryPoint })[0]?.export.path ?? [])
        : []);
  return { entryPoints, entryPoint, matches, summary, activePath, candidates };
}

export function previewRequest(href: string | null) {
  if (!href || href.length > 8192 || !href.startsWith("/") || href.startsWith("//") || href.includes("\\"))
    return;
  const registry = docsRegistry(href);
  if (!registry) return;
  const url = new URL(href, "https://grain.local");
  const id = fromSegments(url.pathname.split("/").slice(2), registry);
  if (!id || !exactVersion(id.version, registry)) return;
  const query: Query = Object.fromEntries(url.searchParams);
  query.symbol = url.searchParams.getAll("symbol");
  query.condition = url.searchParams.getAll("condition");
  const selected = selection(query);
  if (selected.id || selected.path.length) return { id, selected };
}
