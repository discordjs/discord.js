import { createFileRoute } from '@tanstack/react-router';
import { getArticle } from '~/article.functions';
import { site } from '~/catalog';
import { storedSource } from '~/npm/stored';
import { request } from '~/npm/worker-client';
import { cacheHeaders, pageHead } from '~/routes/npm/-http';
import { Reference } from '~/ui/reference';
import { Route as PackageRoute } from '../route';

export const Route = createFileRoute('/npm/@{-$scope}/$package/{-$version}/$symbol/$')({
	// A symbol always follows a version. Otherwise /npm/name/version is the overview.
	params: { parse: (params) => ('version' in params && params.version ? params : false) },
	loaderDeps: ({ search }) => search,
	loader: async ({ context, parentMatchPromise }) => {
		const { source, href } = context;
		if (source) {
			const { loaderData } = await parentMatchPromise;
			const { selected } = site.target(href);
			if (!loaderData) return;
			return request((worker) => worker.article(storedSource(source, loaderData), selected));
		}
		return getArticle({ data: context.href });
	},
	headers: ({ match, loaderData }) => cacheHeaders(loaderData ? match.context.href : undefined),
	head: ({ match, loaderData }) => pageHead(match.context.href, loaderData?.declaration.documentation.summary),
	component: SymbolArticle,
});

function SymbolArticle() {
	const { href, source } = Route.useRouteContext();
	const packageData = PackageRoute.useLoaderData();
	const article = Route.useLoaderData();
	return <Reference href={href} source={source} packageData={packageData} article={article} />;
}
