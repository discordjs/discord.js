import { createFileRoute } from '@tanstack/react-router';
import { cacheHeaders, pageHead } from '../-http';
import { ExternalPackage } from '../../../components/external-package';
import { Reference } from '../../../components/reference';
import { getArticle } from '../../../reference/article.functions';
import { Route as PackageRoute } from './route';

export const Route = createFileRoute('/npm/@{-$scope}/$package/{-$version}/$symbol/$')({
	// Without a version, the final segment belongs to the package overview.
	params: { parse: (params) => ('version' in params && params.version ? params : false) },
	loaderDeps: ({ search }) => search,
	loader: ({ context }) => {
		if (!context.packageHref) return;
		return getArticle({ data: context.href });
	},
	headers: ({ match, loaderData }) => cacheHeaders(loaderData && match.context.href),
	head: ({ match, loaderData }) => pageHead(match.context.href, loaderData?.declaration.documentation.summary),
	component: SymbolArticle,
});

function SymbolArticle() {
	const { href } = Route.useRouteContext();
	const packageData = PackageRoute.useLoaderData();
	const article = Route.useLoaderData();
	if (!packageData) return <ExternalPackage href={href} />;
	return <Reference href={href} packageData={packageData} article={article} />;
}
