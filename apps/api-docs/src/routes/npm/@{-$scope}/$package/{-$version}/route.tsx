import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { getRouterInstance } from '@tanstack/react-start';
import { site } from '~/catalog';
import { resolveRelease } from '~/npm/resolve';
import { request } from '~/npm/worker-client';
import { getPackage, type PackageData } from '~/package.functions';
import { Header } from '~/ui/header';
import { grainHref, resourceUri } from '~/uri';

export const Route = createFileRoute('/npm/@{-$scope}/$package/{-$version}')({
	params: { parse: (params) => (params.package.startsWith('@') ? false : params) },
	ssr: ({ location }) => Boolean(site.target(grainHref(location.href)).pkg),
	beforeLoad: ({ location }) => {
		const uri = resourceUri(location.href);
		if (uri !== location.href) throw redirect({ href: uri, replace: true });

		const href = grainHref(uri);
		const { id, pkg, selected } = site.target(href);
		if (!id) return resolveRelease(href);

		// Only catalog packages are available in the server database.
		return { href, selected, name: id.name, source: pkg ? undefined : { id, entryPoint: selected.entryPoint } };
	},
	// A different symbol uses the same package. Alternate entry points can require the browser reader.
	loaderDeps: ({ search }: { search: Record<string, unknown> }) => ({
		entry: search.entry,
		condition: search.condition,
	}),
	loader: async ({ context }): Promise<PackageData> => {
		const { source } = context;
		if (source) return request((worker) => worker.importRelease(source));
		const packageUri = context.href.split(/[?#]/)[0];
		// The homepage already loaded this exact release for the Client article.
		// Reuse it on the first symbol click, but never substitute it for latest.
		if (!import.meta.env.SSR) {
			const router = await getRouterInstance();
			const home = router.state.matches.find((match) => match.routeId === '/')?.loaderData?.packageData;
			if (home && packageUri === '/npm/' + home.pkg.name + '/' + home.pkg.version) return home;
		}
		return getPackage({ data: packageUri });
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
