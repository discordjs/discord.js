import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { site } from '../../../catalog';
import { Header } from '../../../components/header';
import { getPackage } from '../../../reference/package.functions';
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
		return { href, name: id.name, packageHref: pkg ? href.split(/[?#]/)[0] : null };
	},
	// A different symbol uses the same package. Alternate entry points can require the browser reader.
	loaderDeps: ({ search }: { search: Record<string, unknown> }) => ({
		entry: search.entry,
		condition: search.condition,
	}),
	loader: ({ context }) => {
		if (!context.packageHref) return null;
		return getPackage({ data: context.packageHref });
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
