import { toDeclaration } from './client-notes.ts';
import { getMembers } from './members.ts';
import { minimumRelease, type ReleaseQuery } from './queries.ts';
import { chooseDeclaration } from './selection.ts';
import type { Selection } from './ui/lib/types';

export async function readDeclaration({ db, api, id: pkg }: ReleaseQuery, id: string) {
	const row = await db.get(api.declarations.where({ ids: [id], minimumRelease }).select());
	return row ? toDeclaration(pkg.name, row) : undefined;
}

export async function findDeclaration({ db, api }: ReleaseQuery, selected: Selection) {
	const { path } = selected;
	if (!path.length) return selected.id;

	const lookup = (path: string[]) =>
		db.all(
			api.exports.where({ path }).select({
				declarations: { id: true, symbolId: true, kind: true, overload: true },
			}),
		);
	let rows = await lookup(path);
	if (!rows.length && path[0] !== 'export=') rows = await lookup(['export=', ...path]);
	const choice = chooseDeclaration(
		rows.flatMap((row) => row.declarations),
		selected,
	);
	return choice === null ? null : choice?.id;
}

// Preserve the distinction between a missing route and an ambiguous one.
export async function readArticle(release: ReleaseQuery, selected: Selection) {
	const id = await findDeclaration(release, selected);
	if (id === undefined || id === null) return id;
	const declaration = await readDeclaration(release, id);
	if (!declaration) return;
	return { declaration, members: await getMembers(release, declaration) };
}
