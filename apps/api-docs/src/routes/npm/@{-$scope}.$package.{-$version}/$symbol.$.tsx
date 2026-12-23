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
import { addClientDescription } from '../../../reference/client-notes';
import { publicDeclarationsQuery, releaseQuery } from '../../../reference/queries';
import { grainHref } from '../../../reference/uri';

export const Route = createFileRoute('/npm/@{-$scope}/$package/{-$version}/$symbol/$')({
	// Without a version, the final segment belongs to the package overview.
	params: { parse: (params) => ('version' in params && params.version ? params : false) },
	loaderDeps: ({ search }) => search,
	loader: async ({ location, parentMatchPromise }) => {
		const href = grainHref(location.href);
		if (!site.target(href).pkg) return { href, packageData: null };

		const [parent, article] = await Promise.all([parentMatchPromise, getArticle({ data: href })]);
		return { href, packageData: parent.loaderData, article };
	},
	headers: cacheHeaders,
	head: pageHead,
	component: SymbolArticle,
});

function SymbolArticle() {
	const { href, packageData, article } = Route.useLoaderData();
	if (!packageData) return <ExternalPackage href={href} />;
	return <Reference href={href} packageData={packageData} article={article} />;
}

export const getArticle = createServerFn({ method: 'POST', strict: { output: false } })
	.validator(validateReferenceHref)
	.handler(async ({ data: href }) => {
		const release = releaseQuery(href);
		const { entryPoint, path, id, kind, overload } = site.requireRelease(href).selected;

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

		const { package: pkg, ...declaration } = match.right;
		addClientDescription(pkg, declaration);
		const members = await getMembers(release, declaration);
		return { declaration, members };
	});
