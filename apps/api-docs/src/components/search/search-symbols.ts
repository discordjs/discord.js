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

export function searchSymbols(symbols: readonly SearchSymbol[], input: string) {
	const query = input.trim().toLowerCase();

	function rank({ normalized, name }: SearchSymbol) {
		if (normalized === query) return 0;
		if (name === query) return 1;
		if (normalized.startsWith(query)) return 2;
		return 3;
	}

	return symbols
		.filter((symbol) => (query ? symbol.normalized.includes(query) : symbol.path.length === 1))
		.sort((a, b) => rank(a) - rank(b) || a.label.length - b.label.length)
		.slice(0, 24);
}
