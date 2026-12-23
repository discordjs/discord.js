import { Declaration, Export, Release, eq, on, select } from '@graindoc/aql';
import { validateReferenceHref } from '@graindoc/reference/catalog';
import { notFound } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { site } from '../../catalog';
import { db } from '../../db.server';
import { decorate } from '../../reference/client-notes';
import { publicDeclarationsQuery, releaseQuery } from './-queries';

// Home and direct links both resolve the public name, including aliases and overloads.
export const declarationQuery = createServerFn({ method: 'POST', strict: { output: false } })
	.validator(validateReferenceHref)
	.handler(async ({ data: href }) => {
		const release = releaseQuery(href);
		const { selected, latest } = site.requireRelease(href);
		const { entryPoint, path, id, kind, overload } = selected;
		const binding = select({ symbolId: Export.symbolId })
			.from(select(Export).from(release))
			.where(eq(Export.entryPoint, entryPoint?.path ?? '.'), eq(Export.path, path), eq(Export.release, Release.Public));
		const declarations = publicDeclarationsQuery(release).where(
			...(kind ? [eq(Declaration.kind, kind)] : []),
			...(overload ? [eq(Declaration.overload, overload)] : []),
			...(id ? [eq(Declaration.id, id)] : []),
		);
		const match = await db.get(binding.innerJoin(declarations, on(Export.symbolId, Declaration.symbolId)));
		if (!match) throw notFound();
		const { package: pkg, ...declaration } = match.right;
		decorate(pkg, declaration);
		return {
			href,
			latest,
			selected: { ...selected, id: declaration.id },
			declaration,
			description: declaration.documentation.summary.trim().replace(/\s+/g, ' ').slice(0, 200),
		};
	});
