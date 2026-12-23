import { Declaration, Export, Release, eq, on, select } from '@graindoc/aql';
import { validateReferenceHref } from '@graindoc/reference/catalog';
import { createFileRoute, notFound } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { cacheHeaders, pageHead } from '../-http';
import { site } from '../../../catalog';
import { ExternalPackage } from '../../../components/external-package';
import { getMembers } from '../../../components/members/get-members.server';
import { Reference } from '../../../components/reference';
import { db } from '../../../db.server';
import { decorate } from '../../../reference/client-notes';
import { publicDeclarationsQuery, releaseQuery } from '../../../reference/queries';
import { grainHref } from '../../../reference/uri';

export const Route = createFileRoute('/npm/@{-$scope}/$package/{-$version}/$symbol/$')({
	// Without a version, the final segment belongs to the package overview.
	params: { parse: (params) => ('version' in params && params.version ? params : false) },
	loaderDeps: ({ search }) => search,
	loader: async ({ location, parentMatchPromise }) => {
		const href = grainHref(location.href);
		const { pkg, selected, latest } = site.target(href);
		if (!pkg) return { href, packageData: null, declaration: null };

		// The parent loads the package once. Start the symbol lookup without waiting for it.
		const [parent, { declaration, members }] = await Promise.all([parentMatchPromise, getDeclaration({ data: href })]);
		return {
			href,
			latest,
			packageData: parent.loaderData,
			selected: { ...selected, id: declaration.id },
			declaration,
			members,
		};
	},
	headers: cacheHeaders,
	head: pageHead,
	component: SymbolArticle,
});

function SymbolArticle() {
	const { href, packageData, selected, declaration, members } = Route.useLoaderData();
	if (!packageData || !declaration) return <ExternalPackage href={href} />;
	return (
		<Reference packageData={packageData} href={href} selected={selected} declaration={declaration} members={members} />
	);
}

export const getDeclaration = createServerFn({ method: 'POST', strict: { output: false } })
	.validator(validateReferenceHref)
	.handler(async ({ data: href }) => {
		const release = releaseQuery(href);
		const { selected } = site.requireRelease(href);
		const { entryPoint, path, id, kind, overload } = selected;
		const binding = select({ symbolId: Export.symbolId })
			.from(select(Export).from(release))
			.where(eq(Export.entryPoint, entryPoint?.path ?? '.'), eq(Export.path, path), eq(Export.release, Release.Public));
		let declarations = publicDeclarationsQuery(release);
		if (kind) declarations = declarations.where(eq(Declaration.kind, kind));
		if (overload) declarations = declarations.where(eq(Declaration.overload, overload));
		if (id) declarations = declarations.where(eq(Declaration.id, id));

		const match = await db.get(binding.innerJoin(declarations, on(Export.symbolId, Declaration.symbolId)));
		if (!match) throw notFound();
		const { package: pkg, ...declaration } = match.right;
		decorate(pkg, declaration);
		const members = await getMembers(release, declaration);
		return { declaration, members };
	});
