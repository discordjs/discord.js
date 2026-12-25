import { Declaration, Export, Release, eq, on, select, type PackageQuery } from '@graindoc/aql';
import type { Database } from '@graindoc/crawler/aql';
import { toDeclaration } from './client-notes.ts';
import { getMembers } from './members.ts';
import { publicDeclarationsQuery } from './queries.ts';
import { chooseDeclaration } from './selection.ts';
import type { Selection } from './ui/lib/types';

export async function readDeclaration(db: Database, release: PackageQuery, id: string) {
	const row = await db.get(publicDeclarationsQuery(release).where(eq(Declaration.id, id)));
	return row && toDeclaration(row);
}

// An export names a binding, which may have several overloads. Apply the
// requested entry conditions before choosing among those declarations.
export async function findDeclaration(db: Database, release: PackageQuery, selected: Selection) {
	const { path, entryPoint } = selected;
	if (!path.length) return selected.id;

	const choices = select({
		symbolId: Declaration.symbolId,
		id: Declaration.id,
		kind: Declaration.kind,
		overload: Declaration.overload,
	})
		.from(publicDeclarationsQuery(release))
		.where(eq(Declaration.release, Release.Public));

	async function lookup(parts: string[]) {
		const routes = select({ symbolId: Export.symbolId })
			.from(select(Export).from(release))
			.where(
				eq(Export.entryPoint, entryPoint?.path ?? '.'),
				eq(Export.path, parts),
				eq(Export.release, Release.Public),
			);
		const exact = entryPoint?.conditions
			? routes.where(eq(Export.conditions, entryPoint.conditions.toSorted()))
			: routes;
		return db.all(exact.innerJoin(choices, on(Export.symbolId, Declaration.symbolId)));
	}

	let rows = await lookup(path);
	if (!rows.length && path[0] !== 'export=') rows = await lookup(['export=', ...path]);
	const choice = chooseDeclaration(
		rows.map((row) => row.right),
		selected,
	);
	return choice === null ? null : choice?.id;
}

// Preserve the distinction between a missing route and an ambiguous one.
export async function readArticle(db: Database, release: PackageQuery, selected: Selection) {
	const id = await findDeclaration(db, release, selected);
	if (id === undefined || id === null) return id;
	const declaration = await readDeclaration(db, release, id);
	if (!declaration) return;
	return { declaration, members: await getMembers(db, release, declaration) };
}
