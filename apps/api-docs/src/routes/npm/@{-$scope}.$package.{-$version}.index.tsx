import { pinnedAsset } from '@graindoc/reference/paths';
import { createFileRoute } from '@tanstack/react-router';
import { env } from 'cloudflare:workers';
import { site } from '../../catalog';
import { ExternalPackage, Reference } from '../../components/reference';
import { cacheHeaders, pageHead } from './-http';
import { Route as PackageRoute } from './@{-$scope}.$package.{-$version}';

export const Route = createFileRoute('/npm/@{-$scope}/$package/{-$version}/')({
	loaderDeps: ({ search }) => search,
	loader: ({ location: { href } }) => {
		const { pkg, latest, selected } = site.target(href);
		return { href, latest: pkg ? latest : undefined, selected };
	},
	headers: cacheHeaders,
	head: pageHead,
	component: Overview,
	server: {
		handlers: {
			GET: async ({ request, next }) => {
				const url = new URL(request.url);
				if (import.meta.env.DEV || url.search || !request.headers.get('Accept')?.includes('text/html')) return next();
				if (['Authorization', 'Cookie', 'Range', 'X-TSR-ServerFn', 'Upgrade'].some((h) => request.headers.has(h)))
					return next();
				const pin = site.pinnedPackage(url.pathname);
				if (!pin) return next();
				const asset = await env.ASSETS.fetch(new URL(pinnedAsset(pin, __EXTRACTOR__) + '.html', url));
				if (!asset.ok) return next();
				const headers = new Headers(asset.headers);
				headers.set('X-Grain-HTML', 'STATIC');
				return new Response(asset.body, { headers });
			},
		},
	},
});
function Overview() {
	const packageData = PackageRoute.useLoaderData();
	const data = Route.useLoaderData();
	if (!packageData) return <ExternalPackage href={data.href} />;
	return <Reference {...data} {...packageData} />;
}
