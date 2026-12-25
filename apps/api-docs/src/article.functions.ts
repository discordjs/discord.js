import { Declaration, Export, Release, eq, on, select } from '@graindoc/aql';
import { notFound } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { toDeclaration } from './client-notes';
import { cacheRelease, db } from './db.server';
import { getMembers } from './members';
import { publicDeclarationsQuery, releaseQuery, validateRelease, validateDeclarationId } from './queries';
import { chooseDeclaration } from './selection';

export const getArticle = createServerFn({ method: 'GET', strict: { output: false } })
	.validator(validateRelease)
	.handler(async ({ data: target }) => {
		const release = releaseQuery(target);
		const { entryPoint, path } = target.selected;

		// An export path identifies a symbol. A symbol can have multiple declarations.
		const exportQuery = select({ symbolId: Export.symbolId })
			.from(select(Export).from(release))
			.where(eq(Export.entryPoint, entryPoint?.path ?? '.'), eq(Export.path, path), eq(Export.release, Release.Public));

		const declarations = publicDeclarationsQuery(release);
		const choices = select({
			symbolId: Declaration.symbolId,
			id: Declaration.id,
			kind: Declaration.kind,
			overload: Declaration.overload,
		}).from(declarations);
		const rows = await db.all(exportQuery.innerJoin(choices, on(Export.symbolId, Declaration.symbolId)));
		const choice = chooseDeclaration(
			rows.map((row) => row.right),
			target.selected,
		);
		if (choice === undefined) throw notFound();
		if (choice === null) return;
		const match = await db.get(declarations.where(eq(Declaration.id, choice.id)));
		if (!match) throw notFound();
		const declaration = toDeclaration(match);
		const members = await getMembers(db, release, declaration);
		cacheRelease(target.latest);
		return { declaration, members };
	});

// Grain documentation attributes are JSON, but the model types them as unknown.
export const getLinkedDeclaration = createServerFn({ method: 'GET', strict: { output: false } })
	.validator(validateDeclarationId)
	.handler(async ({ data: { href, id } }) => {
		const target = validateRelease(href);
		const release = releaseQuery(target);
		const declarations = publicDeclarationsQuery(release);
		const match = await db.get(declarations.where(eq(Declaration.id, id)));
		if (!match) return;
		cacheRelease(target.latest);
		return toDeclaration(match);
	});
