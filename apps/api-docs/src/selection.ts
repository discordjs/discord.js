import type { SymbolSummary } from '@graindoc/model';

type Choice = Pick<SymbolSummary, 'id' | 'kind' | 'overload'> & { symbolId?: string | number };
type Selector = Partial<Pick<Choice, 'id' | 'kind' | 'overload'>>;

// Undefined means missing, null means show the remaining choices.
// An explicit choice must match this route. Only default to the first overload
// when all remaining declarations belong to one binding of the same kind.
export function chooseDeclaration<Item extends Choice>(choices: Item[], { id, kind, overload }: Selector) {
	const matches = choices.filter(
		(item) =>
			(!id || item.id === id) &&
			(!kind || item.kind === kind) &&
			(overload === undefined || item.overload === overload),
	);
	const [first] = matches;
	if (matches.length <= 1) return first;
	if (first.symbolId === undefined) return null;
	if (matches.every((item) => item.overload && item.kind === first.kind && item.symbolId === first.symbolId))
		return first;
	return null;
}
