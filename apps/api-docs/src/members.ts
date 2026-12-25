import { baseClass } from '@graindoc/crawler';
import type { Symbol as ApiSymbol } from '@graindoc/model';
import { minimumRelease, type ReleaseQuery } from './queries.ts';
import { memberSummary } from './ui/members/member-summary.ts';

export function getPreviewRows({ db, api }: ReleaseQuery, ids: string[]) {
	return db.all(
		api.declarations.where({ ids, minimumRelease }).select({
			id: true,
			name: true,
			kind: true,
			signature: { text: true },
			source: { start: true },
		}),
	);
}

const memberFields = {
	id: true,
	name: true,
	kind: true,
	path: true,
	visibility: true,
	release: true,
	signature: { text: true, heritage: true },
	documentation: { summary: true, markdown: true },
} as const;

export async function getMembers({ db, api }: ReleaseQuery, owner: ApiSymbol) {
	const base = baseClass(owner);
	const inheritedIds = owner.inherited_members?.flatMap(({ target }) => target.target ?? []) ?? [];
	if (base) inheritedIds.push(base);
	const children = (parent: string | string[]) =>
		db.all(api.declarations.where({ parent, minimumRelease }).select(memberFields));
	const byIds = (ids: string[]) => db.all(api.declarations.where({ ids, minimumRelease }).select(memberFields));

	const [direct, inherited] = await Promise.all([children(owner.id), inheritedIds.length ? byIds(inheritedIds) : []]);
	const visible = [...direct, ...inherited].filter((item) => item !== null);
	const members = new Map(visible.map((item) => [item.id, item]));

	// An override may skip the immediate base. Read the chain once before rendering.
	const names = new Set(direct.filter((item) => item.kind === 'method').map((item) => item.name));
	const parents = names.size && base ? await readBases(base) : [];
	const methods = parents.length ? await children(parents) : [];
	for (const method of methods) {
		if (method.kind === 'method' && names.has(method.name)) members.set(method.id, method);
	}

	return [...members.values()].map(({ documentation, ...member }) => ({
		...member,
		documentation: { summary: memberSummary(documentation.summary || documentation.markdown), markdown: '' },
	}));

	async function readBases(first: string) {
		const parents = new Set<string>();
		let id: string | undefined = first;
		while (id && id !== owner.id && !parents.has(id)) {
			const parent = members.get(id) ?? (await byIds([id]))[0];
			if (parent?.kind !== 'class') break;
			parents.add(id);
			members.set(id, parent);
			id = baseClass(parent);
		}
		return [...parents];
	}
}
