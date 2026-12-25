import { createFileRoute } from '@tanstack/react-router';
import { site } from '~/catalog';
import { storedSource } from '~/npm/stored';
import { request } from '~/npm/worker-client';
import { cacheHeaders, pageHead } from '~/routes/npm/-http';
import { Reference } from '~/ui/reference';
import { Route as PackageRoute } from './route';

export const Route = createFileRoute('/npm/@{-$scope}/$package/{-$version}/')({
	loaderDeps: ({ search }) => search,
	loader: async ({ context, parentMatchPromise }) => {
		const { source, href } = context;
		const { selected } = site.target(href);
		if (!source || !selected.id) return;
		const { loaderData } = await parentMatchPromise;
		if (!loaderData) return;
		return request((worker) => worker.article(storedSource(source, loaderData), selected));
	},
	headers: ({ match }) => cacheHeaders(match.context.href),
	head: ({ match }) => pageHead(match.context.href),
	component: Overview,
});

function Overview() {
	const { href, source } = Route.useRouteContext();
	const packageData = PackageRoute.useLoaderData();
	return <Reference href={href} source={source} packageData={packageData} article={Route.useLoaderData()} />;
}
