import { pinnedAsset } from '@graindoc/reference/paths';
import { createFileRoute } from '@tanstack/react-router';
import { env } from 'cloudflare:workers';
import { cacheHeaders, pageHead } from '../-http';
import { site } from '../../../catalog';
import { ExternalPackage } from '../../../components/external-package';
import { Reference } from '../../../components/reference';

export const Route = createFileRoute('/npm/@{-$scope}/$package/{-$version}/')({
	loaderDeps: ({ search }) => search,
	loader: async ({ context, parentMatchPromise }) => {
		const { loaderData } = await parentMatchPromise;
		return { href: context.href, packageData: loaderData?.packageData };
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
	const pin = site.pinnedPackage(url.pathname);
	if (!pin || import.meta.env.DEV || url.search) return;

	const accept = request.headers.get('Accept') ?? '*/*';
	const wantsHtml = accept.includes('text/html') || accept.includes('*/*');
	const bypass = ['Authorization', 'Cookie', 'Range', 'X-TSR-ServerFn', 'Upgrade'];
	if (!wantsHtml || bypass.some((header) => request.headers.has(header))) return;

	const asset = await env.ASSETS.fetch(new URL(pinnedAsset(pin, __EXTRACTOR__) + '.html', url));
	if (!asset.ok) return;
	const headers = new Headers(asset.headers);
	headers.set('X-Grain-HTML', 'STATIC');
	return new Response(asset.body, { headers });
}
