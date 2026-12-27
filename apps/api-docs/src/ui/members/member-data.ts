import { clientNote } from '../../client-notes';
import type { MemberListProps } from './member-list';
import { memberEntries } from './member-origin';
import { memberSummary } from './member-summary';

export type MemberEntry = ReturnType<typeof memberEntries>[number];

function describeOrigin(entry: MemberEntry, view: MemberListProps['view']) {
	const { inherited, name } = entry;
	if (inherited) {
		const parent = inherited.target.path?.at(-2) ?? (entry.symbol?.parent && view.summary(entry.symbol.parent)?.name);
		return { badge: 'Inherited', label: parent ? `Inherited from ${parent}.${name}` : 'Inherited' };
	}
	const parent = entry.symbol && view.memberSummaries.get(entry.symbol.id)?.overrides;
	if (parent) return { badge: 'Overrides', label: `Overrides ${parent}.${name}` };
}

export function useMembers(props: MemberListProps, filter: string) {
	const { view } = props;
	const entries = memberEntries(props);
	const query = filter.trim().toLowerCase();
	const visible = entries.filter((entry) => entry.name.toLowerCase().includes(query));
	const members = [];
	for (const entry of visible) {
		const symbol = entry.symbol && view.memberSummaries.get(entry.symbol.id);
		const signature = entry.inherited?.signature ?? symbol?.signature;
		const summary = symbol && memberSummary(symbol.documentation.summary);
		members.push({
			symbol,
			name: entry.name,
			href: entry.destination,
			kind: entry.symbol?.kind ?? entry.inherited?.target.kind,
			overload: entry.symbol?.overload,
			signature: signature?.text?.trim().replace(/;$/, '') || entry.name,
			origin: describeOrigin(entry, view),
			summary: summary || (symbol && clientNote(view.meta.id.name, view.meta.id.version, symbol.path)),
		});
	}
	return { members, total: entries.length };
}

export type Member = ReturnType<typeof useMembers>['members'][number];
