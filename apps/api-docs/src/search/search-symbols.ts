import type { FragmentPackage } from "@graindoc/crawler";
import { Kind, ne, on, select, symbols as s, Visibility } from "@graindoc/aql";
import { query, visible } from "../reference/queries.ts";

const searchable = select({ id: s.id, path: s.path, name: s.name, kind: s.kind, overload: s.overload })
  .from(s)
  .where(...visible, ne(s.kind, Kind.TypeParameter));

const owners = select({ hidden: s.hidden, visibility: s.visibility }).from(s);
const withOwner = searchable.leftJoin(owners, on(s.parent, s.id));

async function readIndex(view: FragmentPackage) {
  const rows = await query(view, (db) => db.all(withOwner));
  return rows.flatMap(({ left: { id, path, kind, overload, name }, right: owner }) => {
    if (!path.length || (owner && (owner.hidden || owner.visibility !== Visibility.Public))) return [];
    const label = path.join(".");
    return [{ id, path, kind, overload, label, normalized: label.toLowerCase(), name: name.toLowerCase() }];
  });
}

type SearchIndex = Awaited<ReturnType<typeof readIndex>>;
export type SearchSymbol = SearchIndex[number];

// Run the projection once per view. Typing only ranks the local results.
const indexes = new WeakMap<FragmentPackage, Promise<SearchIndex>>();
export function searchIndex(view: FragmentPackage) {
  const existing = indexes.get(view);
  if (existing) return existing;
  const pending = readIndex(view);
  indexes.set(view, pending);
  pending.catch(() => indexes.delete(view));
  return pending;
}

function rank(label: string, name: string, query: string) {
  if (label === query) return 0;
  if (name === query) return 1;
  if (label.startsWith(query)) return 2;
  return 3;
}

export function searchSymbols(symbols: readonly SearchSymbol[], input: string) {
  const query = input.trim().toLowerCase();
  const matches = [];
  for (const symbol of symbols) {
    if (!query && symbol.path.length > 1) continue;
    const { label, normalized } = symbol;
    if (!normalized.includes(query)) continue;
    matches.push({ symbol, label, rank: rank(normalized, symbol.name, query) });
  }
  matches.sort((a, b) => a.rank - b.rank || a.label.length - b.label.length);
  return matches.slice(0, 24);
}
