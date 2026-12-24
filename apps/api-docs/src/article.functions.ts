import { Declaration, Export, Release, eq, on, select } from '@graindoc/aql';
import { notFound } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { toDeclaration } from './client-notes';
import { cacheRelease, db } from './db.server';
import { getMembers } from './members.server';
import { publicDeclarationsQuery, releaseQuery, validateRelease, validateDeclarationId } from './queries';

export const getArticle = createServerFn({ method: 'GET', strict: { output: false } })
	.validator(validateRelease)
	.handler(async ({ data: target }) => {
		const release = releaseQuery(target);
		const { entryPoint, path, id, kind, overload } = target.selected;

		// An export path identifies a symbol. A symbol can have multiple declarations.
		const exportQuery = select({ symbolId: Export.symbolId })
			.from(select(Export).from(release))
			.where(eq(Export.entryPoint, entryPoint?.path ?? '.'), eq(Export.path, path), eq(Export.release, Release.Public));

		let declarations = publicDeclarationsQuery(release);
		if (kind) declarations = declarations.where(eq(Declaration.kind, kind));
		if (overload) declarations = declarations.where(eq(Declaration.overload, overload));
		if (id) declarations = declarations.where(eq(Declaration.id, id));

		const match = await db.get(exportQuery.innerJoin(declarations, on(Export.symbolId, Declaration.symbolId)));
		if (!match) throw notFound();

		const declaration = toDeclaration(match.right);
		const members = await getMembers(release, declaration);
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
