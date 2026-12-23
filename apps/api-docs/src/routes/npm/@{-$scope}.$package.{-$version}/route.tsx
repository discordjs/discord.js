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
	beforeLoad: ({ location: { href } }) => {
		const uri = resourceUri(href);
		if (uri !== href) throw redirect({ href: uri, replace: true });
		const target = grainHref(href);
		if (!site.target(target).id) return resolveRelease(target);
	},
	// A different symbol uses the same package. Alternate entry points can require the browser reader.
	loaderDeps: ({ search }: { search: Record<string, unknown> }) => ({
		entry: search.entry,
		condition: search.condition,
	}),
	loader: async ({ location }) => {
		const href = grainHref(location.href);
		if (!site.target(href).pkg) return null;
		const packageHref = href.split(/[?#]/)[0];
		const packageData = await getPackage({ data: packageHref });
		return packageData;
	},
});

export const getPackage = createServerFn({ method: 'GET' })
	.validator(validateReferenceHref)
	.handler(async ({ data: href }) => {
		const release = releaseQuery(href);
		const visible = publicDeclarationsQuery(release);
		const summaries = select({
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
		const owners = select({ id: Declaration.id }).from(visible);
		const [pkg, exports, declarationsWithOwners] = await Promise.all([
			db.get(
				select({
					name: Package.name,
					version: Package.version,
					ecosystem: Package.ecosystem,
					metadata: Package.metadata,
				}).from(release),
			),
			db.all(
				select({
					symbolId: Export.symbolId,
					path: Export.path,
					entryPoint: Export.entryPoint,
					conditions: Export.conditions,
				}).from(select(Export).from(release)),
			),
			db.all(summaries.leftJoin(owners, on(Declaration.parent, Declaration.id))),
		]);
		if (!pkg) throw Error('Unknown package');
		// Keep top-level declarations and members of visible owners.
		const declarations = declarationsWithOwners.flatMap(({ left: declaration, right: owner }) =>
			declaration.parent && !owner ? [] : [declaration],
		);
		return { pkg, exports, declarations } satisfies ReferenceRows;
	});
