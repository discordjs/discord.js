import { symbolTree, canOverride, methodKey } from '@graindoc/crawler';
import type { Symbol } from '@graindoc/model';
import { clientNote } from '../../client-notes';
import { readDeclaration } from '../read-declaration';
import type { MemberListProps } from './member-list';
import { memberEntries } from './member-origin';
import { memberSummary } from './member-summary';

type MemberSource = Pick<MemberListProps, 'owner' | 'view'>;

function readMember(view: MemberListProps['view'], id: string) {
	return view.memberSummaries?.get(id) ?? readDeclaration(view, id);
}

function useBaseMethods({ owner, view }: MemberSource, entries: readonly MemberEntry[]) {
	const methods = new Map<string, string>();
	const names = new Set(entries.flatMap((item) => (item.symbol && canOverride(item.symbol) ? [item.symbol.name] : [])));
	if (!names.size) return methods;
	const root = symbolTree(view).get(owner.id);
	if (!root) return methods;
	for (const parent of root.bases((node) => (node.id === owner.id ? owner : readMember(view, node.id)))) {
		const candidates = parent.children.filter(({ summary }) => canOverride(summary) && names.has(summary.name));
		for (const child of candidates) {
			const method = readMember(view, child.id);
			if (method && !methods.has(methodKey(method))) methods.set(methodKey(method), parent.name);
		}
	}
	return methods;
}

export type MemberEntry = ReturnType<typeof memberEntries>[number];

function describeOrigin(
	entry: MemberEntry,
	symbol: Symbol | undefined,
	view: MemberListProps['view'],
	methods: Map<string, string>,
) {
	const { inherited, name } = entry;
	if (inherited) {
		const parent = inherited.target.path?.at(-2) ?? (symbol?.parent && view.summary(symbol.parent)?.name);
		return { badge: 'Inherited', label: parent ? `Inherited from ${parent}.${name}` : 'Inherited' };
	}
	if (!symbol || !canOverride(symbol)) return;
	const parent = methods.get(methodKey(symbol));
	if (parent) return { badge: 'Overrides', label: `Overrides ${parent}.${name}` };
}

export function useMembers(props: MemberListProps, filter: string) {
	const { view } = props;
	const entries = memberEntries(props);
	const query = filter.trim().toLowerCase();
	const visible = entries.filter((entry) => entry.name.toLowerCase().includes(query));
	const methods = useBaseMethods(props, visible);
	const members = [];
	for (const entry of visible) {
		const symbol = entry.symbol && readMember(view, entry.symbol.id);
		const signature = entry.inherited?.signature ?? symbol?.signature;
		const summary = symbol && memberSummary(symbol.documentation.summary || symbol.documentation.markdown);
		members.push({
			symbol,
			name: entry.name,
			href: entry.destination,
			kind: entry.symbol?.kind ?? entry.inherited?.target.kind,
			overload: entry.symbol?.overload,
			signature: signature?.text?.trim().replace(/;$/, '') || entry.name,
			origin: describeOrigin(entry, symbol, view, methods),
			summary: summary || (symbol && clientNote(view.meta.id.name, view.meta.id.version, symbol.path)),
		});
	}
	return { members, total: entries.length };
}

export type Member = ReturnType<typeof useMembers>['members'][number];
