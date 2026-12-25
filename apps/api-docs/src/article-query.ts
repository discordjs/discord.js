import type { PackageReader } from '@graindoc/client/helpers';
import { toDeclaration } from './client-notes.ts';
import { getMembers } from './members.ts';
import { chooseDeclaration } from './selection.ts';
import type { Selection } from './ui/lib/types';

export async function readDeclaration(reader: PackageReader, name: string, id: string) {
	const row = await reader.getDeclaration(id);
	return row ? toDeclaration(name, row) : undefined;
}

export async function findDeclaration(reader: PackageReader, selected: Selection) {
	const { path } = selected;
	if (!path.length) return selected.id;

	let rows = await reader.findExports(path);
	if (!rows.length && path[0] !== 'export=') rows = await reader.findExports(['export=', ...path]);
	const choice = chooseDeclaration(
		rows.flatMap((row) => row.declarations),
		selected,
	);
	return choice === null ? null : choice?.id;
}

// Preserve the distinction between a missing route and an ambiguous one.
export async function readArticle(reader: PackageReader, name: string, selected: Selection) {
	const id = await findDeclaration(reader, selected);
	if (id === undefined || id === null) return id;
	const declaration = await readDeclaration(reader, name, id);
	if (!declaration) return;
	return { declaration, members: await getMembers(reader, declaration) };
}
