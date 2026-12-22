import type { FragmentExport, FragmentPackage } from "@graindoc/crawler";
import type { SymbolSummary, EntryPoint } from "@graindoc/model";
import type { NavigationRow, RouteHref } from "./types.ts";
export { kindInfo, sortGroups } from "../../docs-ui/lib/kinds";
// TypeScript's export assignment is a routing segment, not an identifier.
export function publicPath(path: string[], name?: string) {
  if (path[0] !== "export=") return path;
  if (path.length > 1) return path.slice(1);
  return [name && name !== "export=" && !name.includes("/") ? name : "Module export"];
}
export function rootExports(view: FragmentPackage, entryPoint?: EntryPoint) {
  const entries = view.children([], { entryPoint });
  const nested = entries.some(
    (item) => item.export.path[0] === "export=" && item.symbol?.kind === "namespace",
  )
    ? view.children(["export="], { entryPoint })
    : [];
  if (!nested.length) return entries;
  return [
    ...entries.filter((item) => item.export.path[0] !== "export=" || item.symbol?.kind !== "namespace"),
    ...nested,
  ];
}

// Only explicit package targets indicate dependency re-exports. Local barrel
// exports, aliases and references in a signature do not change ownership.
export function exportSource(item: FragmentExport) {
  return item.symbol ? undefined : item.export.target?.package;
}

export function exportKind(item: FragmentExport) {
  return exportSource(item) ? "re-export" : item.symbol?.kind;
}

export function visibleExport(item: FragmentExport, kind?: string) {
  return kind ? exportKind(item) === kind : !exportSource(item);
}

// An overload picker on the declaration page keeps the sidebar compact.
// Never merge different kinds or unrelated declarations sharing an export name.
export function navigationItems(
  entries: FragmentExport[],
  href: RouteHref,
  summary?: SymbolSummary,
  path: string[] = [],
) {
  const items = new Map<string, NavigationRow>();
  for (const item of entries) {
    const { symbol } = item;
    const kind = exportKind(item);
    const key = JSON.stringify([
      item.export.path,
      kind,
      symbol?.overload ? null : (symbol?.id ?? item.export.target),
    ]);
    const active = summary && summary.id === symbol?.id ? "page" : undefined;
    const existing = items.get(key);
    if (existing) {
      existing.active ||= active;
      if (active) existing.href = href(item) ?? existing.href;
      continue;
    }
    const destination = href(item);
    if (destination)
      items.set(key, {
        label: publicPath(item.export.path, symbol?.name).join("."),
        kind,
        href: destination,
        active,
      });
  }
  const rows = Array.from(items.values());
  if (path.length > 1 && !rows.some((row) => row.active)) {
    const parent = rows.find(
      (row) =>
        row.label === path[0] &&
        ["class", "namespace", "interface", "enum", "module"].includes(row.kind ?? ""),
    );
    if (parent) parent.active = "location";
  }
  return rows;
}

// Keep each destination prefix only once, including cross-package re-exports.
// Any URL that cannot round-trip exactly stays verbatim (e.g. overload IDs).
type PackedRow = [string, string | null, (string | number)?, NavigationRow["active"]?];
export type PackedNavigation = { prefixes: string[]; rows: PackedRow[] };

function symbolPrefix(overview: string) {
  return overview + (overview.includes("?") ? "&" : "?") + "symbol=";
}

export function packNavigation(rows: NavigationRow[], overview: string): PackedNavigation {
  const prefixes = new Map([[symbolPrefix(overview), 0]]);
  const packed = rows.map(({ label, kind, href, active }) => {
    const row: PackedRow = [label, kind ?? null];
    let target: number | string = href;
    if (href.endsWith(label)) {
      const prefix = href.slice(0, href.length - label.length);
      if (prefix.endsWith("symbol=")) {
        if (!prefixes.has(prefix)) prefixes.set(prefix, prefixes.size);
        target = prefixes.get(prefix)!;
      }
    }
    if (target !== 0 || active) row.push(target);
    if (active) row.push(active);
    return row;
  });
  return { prefixes: [...prefixes.keys()], rows: packed };
}

export function unpackNavigation({ rows, prefixes }: PackedNavigation): NavigationRow[] {
  return rows.map(([label, kind, target = 0, active]) => ({
    label,
    kind: kind ?? undefined,
    href: typeof target === "number" ? prefixes[target] + label : target,
    active,
  }));
}

// Many packages repeat import and require conditions on every subpath.
export type EntryTable = { paths: [string, ...number[]][]; variants: string[][] };

export function packEntries(points: EntryPoint[]): EntryTable {
  const variants: string[][] = [];
  const keys = new Map<string, number>();
  const paths: EntryTable["paths"] = [];
  for (const point of points) {
    const conditions = point.conditions ?? [];
    const key = JSON.stringify(conditions);
    if (!keys.has(key)) {
      keys.set(key, variants.length);
      variants.push(conditions);
    }
    const index = keys.get(key)!;
    const last = paths.at(-1);
    if (last && last[0] === point.path) last.push(index);
    else paths.push([point.path, index]);
  }
  return { paths, variants };
}

export function unpackEntries({ paths, variants }: EntryTable): EntryPoint[] {
  return paths.flatMap(([path, ...indices]) =>
    indices.map((index) => ({ path, conditions: variants[index] })),
  );
}
