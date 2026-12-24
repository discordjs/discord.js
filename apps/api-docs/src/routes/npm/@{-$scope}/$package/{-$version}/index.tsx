import { pinnedAsset } from '@graindoc/server/paths';
import { compiler } from '@graindoc/server/worker';
import { createFileRoute } from '@tanstack/react-router';
import { env } from 'cloudflare:workers';
import { site } from '~/catalog';
import { cacheHeaders, pageHead } from '~/routes/npm/-http';
import { ExternalPackage } from '~/ui/external-package';
import { Reference } from '~/ui/reference';
import { Route as PackageRoute } from './route';

export const Route = createFileRoute('/npm/@{-$scope}/$package/{-$version}/')({
	headers: ({ match }) => cacheHeaders(match.context.href),
	head: ({ match }) => pageHead(match.context.href),
	component: Overview,
	server: {
		handlers: {
			GET: async ({ request, next }) => (await pinnedOverview(request)) ?? next(),
		},
	},
});

function Overview() {
	const { href } = Route.useRouteContext();
	const packageData = PackageRoute.useLoaderData();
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

	const asset = await env.ASSETS.fetch(new URL(pinnedAsset(pin, compiler) + '.html', url));
	if (!asset.ok) return;
	const headers = new Headers(asset.headers);
	headers.set('X-Grain-HTML', 'STATIC');
	return new Response(asset.body, { headers });
}
