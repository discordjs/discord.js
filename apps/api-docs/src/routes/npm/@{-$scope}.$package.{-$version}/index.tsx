import { pinnedAsset } from '@graindoc/reference/paths';
import { createFileRoute } from '@tanstack/react-router';
import { env } from 'cloudflare:workers';
import { cacheHeaders, pageHead } from '../-http';
import { site } from '../../../catalog';
import { ExternalPackage } from '../../../components/external-package';
import { Reference } from '../../../components/reference';

export const Route = createFileRoute('/npm/@{-$scope}/$package/{-$version}/')({
	loaderDeps: ({ search }) => search,
	loader: async ({ location, parentMatchPromise }) => {
		const parent = await parentMatchPromise;
		return { href: location.href, packageData: parent.loaderData };
	},
	headers: cacheHeaders,
	head: pageHead,
	component: Overview,
	server: {
		handlers: {
			GET: async ({ request, next }) => (await pinnedOverview(request)) ?? next(),
		},
	},
});

function Overview() {
	const { href, packageData } = Route.useLoaderData();
	if (!packageData) return <ExternalPackage href={href} />;
	return <Reference href={href} packageData={packageData} />;
}

// Only plain HTML requests for a pinned overview can use the build artifact.
async function pinnedOverview(request: Request) {
	const url = new URL(request.url);
	if (import.meta.env.DEV || url.search) return;
	const accept = request.headers.get('Accept') ?? '*/*';
	if (!accept.includes('text/html') && !accept.includes('*/*')) return;
	if (['Authorization', 'Cookie', 'Range', 'X-TSR-ServerFn', 'Upgrade'].some((h) => request.headers.has(h))) return;
	const pin = site.pinnedPackage(url.pathname);
	if (!pin) return;
	const asset = await env.ASSETS.fetch(new URL(pinnedAsset(pin, __EXTRACTOR__) + '.html', url));
	if (!asset.ok) return;
	const headers = new Headers(asset.headers);
	headers.set('X-Grain-HTML', 'STATIC');
	return new Response(asset.body, { headers });
}
