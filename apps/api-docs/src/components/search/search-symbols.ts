import { Kind } from '@graindoc/aql';
import type { ReferenceRows } from '@graindoc/reference/release';

export function searchOptions(declarations: ReferenceRows['declarations']) {
	return declarations
		.filter(({ path, kind }) => path.length > 0 && kind !== Kind.TypeParameter)
		.map(({ id, path, kind, overload, name }) => {
			const label = path.join('.');
			return { id, path, kind, overload, label, normalized: label.toLowerCase(), name: name.toLowerCase() };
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

	const matches = query
		? symbols.filter(({ normalized }) => normalized.includes(query))
		: symbols.filter(({ path }) => path.length === 1);

	matches.sort((a, b) => rank(a) - rank(b) || a.label.length - b.label.length);
	return matches.slice(0, 24);
}
