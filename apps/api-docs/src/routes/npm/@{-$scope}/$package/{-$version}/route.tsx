import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { site } from '~/catalog';
import { resolveRelease } from '~/npm/resolve';
import { getPackage } from '~/package.functions';
import { Header } from '~/ui/header';
import { grainHref, resourceUri } from '~/uri';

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
		return { href, name: id.name, isExternal: !pkg };
	},
	// A different symbol uses the same package. Alternate entry points can require the browser reader.
	loaderDeps: ({ search }: { search: Record<string, unknown> }) => ({
		entry: search.entry,
		condition: search.condition,
	}),
	loader: ({ context }) => {
		if (context.isExternal) return null;
		return getPackage({ data: context.href });
	},
	component: PackageLayout,
});

function PackageLayout() {
	const { name } = Route.useRouteContext();
	const packageData = Route.useLoaderData();
	return (
		<>
			<Header name={name} packageData={packageData} />
			<Outlet />
		</>
	);
}
