import { Kind } from '@graindoc/aql';
import type { ReferenceRows } from '@graindoc/reference/release';

export function searchOptions(declarations: ReferenceRows['declarations']) {
	return declarations.flatMap(({ id, path, kind, overload, name }) => {
		if (!path.length || kind === Kind.TypeParameter) return [];
		const label = path.join('.');
		return [{ id, path, kind, overload, label, normalized: label.toLowerCase(), name: name.toLowerCase() }];
	});
}

export type SearchSymbol = ReturnType<typeof searchOptions>[number];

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
		const { normalized } = symbol;
		if (!normalized.includes(query)) continue;
		matches.push({ symbol, rank: rank(normalized, symbol.name, query) });
	}
	matches.sort((a, b) => a.rank - b.rank || a.symbol.label.length - b.symbol.label.length);
	return matches.slice(0, 24).map(({ symbol }) => symbol);
}
