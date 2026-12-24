import type { MemberListProps } from './member-list';

export function memberEntries({ owner, entries, view, href, hrefFor }: MemberListProps) {
	const direct = entries.map((item) => ({
		name: item.symbol?.name ?? item.export.path.at(-1) ?? '',
		symbol: item.symbol,
		destination: href(item),
		inherited: undefined,
	}));
	const ids = new Set(direct.map((row) => row.symbol?.id));
	const inherited = (owner.inherited_members ?? []).flatMap((member) => {
		const target = member.target;
		if (target.target && ids.has(target.target)) return [];
		const symbol = target.target ? view.summary(target.target) : undefined;
		return [
			{
				name: target.path?.at(-1) ?? symbol?.name ?? 'Declaration',
				symbol,
				destination: hrefFor(target, symbol),
				inherited: member,
			},
		];
	});
	return [...direct, ...inherited].sort((a, b) => a.name.localeCompare(b.name, 'en'));
}
