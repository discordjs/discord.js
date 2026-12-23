import type { FragmentPackage } from "@graindoc/crawler";
import { eq, Kind, ne, on, select, symbols as s, Visibility } from "@graindoc/aql";
import { connect } from "@graindoc/crawler/aql";

const searchable = select({ id: s.id, path: s.path, name: s.name, kind: s.kind, overload: s.overload })
  .from(s)
  .where(eq(s.visibility, Visibility.Public), ne(s.hidden, true), ne(s.kind, Kind.TypeParameter));

const owners = select({ hidden: s.hidden, visibility: s.visibility }).from(s);
const withOwner = searchable.leftJoin(owners, on(s.parent, s.id));

async function readIndex(view: FragmentPackage) {
  const db = connect();
  db.attach(view);
  try {
    const rows = await db.all(withOwner);
    return rows
      .filter(({ right: owner }) => !owner || (!owner.hidden && owner.visibility === Visibility.Public))
      .map(({ left }) => left);
  } finally {
    db.close();
  }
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
  if (name.toLowerCase() === query) return 1;
  if (label.startsWith(query)) return 2;
  return 3;
}

export function searchSymbols(symbols: readonly SearchSymbol[], input: string) {
  const query = input.trim().toLowerCase();
  const matches = [];
  for (const symbol of symbols) {
    if (!symbol.path.length || (!query && symbol.path.length > 1)) continue;
    const label = symbol.path.join(".");
    const normalized = label.toLowerCase();
    if (!normalized.includes(query)) continue;
    matches.push({ symbol, label, rank: rank(normalized, symbol.name, query) });
  }
  matches.sort((a, b) => a.rank - b.rank || a.label.length - b.label.length);
  return matches.slice(0, 24);
}
