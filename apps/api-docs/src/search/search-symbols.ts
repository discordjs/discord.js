import type { SymbolSummary } from "@graindoc/model";

function rank(label: string, name: string, query: string) {
  if (label === query) return 0;
  if (name.toLowerCase() === query) return 1;
  if (label.startsWith(query)) return 2;
  return 3;
}

export function searchSymbols(symbols: readonly SymbolSummary[], input: string) {
  const query = input.trim().toLowerCase();
  const matches = [];
  for (const symbol of symbols) {
    if (symbol.hidden || symbol.visibility !== "public" || symbol.kind === "type-parameter") continue;
    if (!symbol.path.length || (!query && symbol.path.length > 1)) continue;
    const label = symbol.path.join(".");
    const normalized = label.toLowerCase();
    if (!normalized.includes(query)) continue;
    matches.push({ symbol, label, rank: rank(normalized, symbol.name, query) });
  }
  matches.sort((a, b) => a.rank - b.rank || a.label.length - b.label.length);
  return matches.slice(0, 24);
}
