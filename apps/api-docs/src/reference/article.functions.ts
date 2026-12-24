import { Declaration, Export, Release, eq, on, select } from '@graindoc/aql';
import { notFound } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { getMembers } from '../components/members/get-members.server';
import { db } from '../db.server';
import { toDeclaration } from './client-notes';
import { publicDeclarationsQuery, releaseQuery, validateRelease } from './queries';

export const getArticle = createServerFn({ method: 'POST', strict: { output: false } })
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
		return { declaration, members };
	});
