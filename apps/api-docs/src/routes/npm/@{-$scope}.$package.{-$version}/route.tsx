import { Declaration, Export, Package, on, select } from '@graindoc/aql';
import { validateReferenceHref } from '@graindoc/reference/catalog';
import type { ReferenceRows } from '@graindoc/reference/release';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { site } from '../../../catalog';
import { db } from '../../../db.server';
import { publicDeclarationsQuery, releaseQuery } from '../../../reference/queries';
import { grainHref, resourceUri } from '../../../reference/uri';
import { resolveRelease } from '../../open';

export const Route = createFileRoute('/npm/@{-$scope}/$package/{-$version}')({
	params: { parse: (params) => (params.package.startsWith('@') ? false : params) },
	ssr: ({ location }) => !!site.target(grainHref(location.href)).pkg,
	beforeLoad: ({ location }) => {
		const uri = resourceUri(location.href);
		if (uri !== location.href) throw redirect({ href: uri, replace: true });

		const href = grainHref(uri);
		const { id, pkg } = site.target(href);
		if (!id) return resolveRelease(href);

		// Only catalog packages are available in the server database.
		return { href, packageHref: pkg ? href.split(/[?#]/)[0] : null };
	},
	// A different symbol uses the same package. Alternate entry points can require the browser reader.
	loaderDeps: ({ search }: { search: Record<string, unknown> }) => ({
		entry: search.entry,
		condition: search.condition,
	}),
	loader: async ({ context: { packageHref } }) => {
		const packageData = packageHref ? await getPackage({ data: packageHref }) : null;
		return { href: packageHref, packageData };
	},
});

export const getPackage = createServerFn({ method: 'GET' })
	.validator(validateReferenceHref)
	.handler(async ({ data: href }) => {
		const release = releaseQuery(href);

		const packageQuery = select({
			name: Package.name,
			version: Package.version,
			ecosystem: Package.ecosystem,
			metadata: Package.metadata,
		}).from(release);

		const exportsQuery = select({
			symbolId: Export.symbolId,
			path: Export.path,
			entryPoint: Export.entryPoint,
			conditions: Export.conditions,
		}).from(select(Export).from(release));

		const visible = publicDeclarationsQuery(release);
		const summariesQuery = select({
			id: Declaration.id,
			symbolId: Declaration.symbolId,
			name: Declaration.name,
			path: Declaration.path,
			kind: Declaration.kind,
			parent: Declaration.parent,
			visibility: Declaration.visibility,
			release: Declaration.release,
			overload: Declaration.overload,
		}).from(visible);
		const ownersQuery = select({ id: Declaration.id }).from(visible);

		const [pkg, exports, declarationsWithOwners] = await Promise.all([
			db.get(packageQuery),
			db.all(exportsQuery),
			db.all(summariesQuery.leftJoin(ownersQuery, on(Declaration.parent, Declaration.id))),
		]);
		if (!pkg) throw Error('Unknown package');

		// Keep top-level declarations and members of visible owners.
		const declarations = declarationsWithOwners
			.filter(({ left: declaration, right: owner }) => !declaration.parent || owner)
			.map(({ left: declaration }) => declaration);
		return { pkg, exports, declarations } satisfies ReferenceRows;
	});
