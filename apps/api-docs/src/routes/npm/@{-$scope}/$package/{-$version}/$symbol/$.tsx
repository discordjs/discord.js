import { createFileRoute } from '@tanstack/react-router';
import { getArticle } from '~/article.functions';
import { cacheHeaders, pageHead } from '~/routes/npm/-http';
import { ExternalPackage } from '~/ui/external-package';
import { Reference } from '~/ui/reference';
import { Route as PackageRoute } from '../route';

export const Route = createFileRoute('/npm/@{-$scope}/$package/{-$version}/$symbol/$')({
	// A symbol always follows a version. Otherwise /npm/name/version is the overview.
	params: { parse: (params) => ('version' in params && params.version ? params : false) },
	loaderDeps: ({ search }) => search,
	loader: ({ context }) => {
		if (context.isExternal) return;
		return getArticle({ data: context.href });
	},
	headers: ({ match, loaderData }) => cacheHeaders(loaderData ? match.context.href : undefined),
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
