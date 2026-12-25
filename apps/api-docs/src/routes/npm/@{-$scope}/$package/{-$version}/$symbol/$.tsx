import { createFileRoute } from '@tanstack/react-router';
import { cacheHeaders, pageHead } from '~/routes/npm/-http';
import { loadArticle, PackageReference } from '../-reference';

export const Route = createFileRoute('/npm/@{-$scope}/$package/{-$version}/$symbol/$')({
	// A symbol always follows a version. Otherwise /npm/name/version is the overview.
	params: { parse: (params) => ('version' in params && params.version ? params : false) },
	loaderDeps: ({ search }) => search,
	loader: loadArticle,
	headers: ({ match, loaderData }) => cacheHeaders(loaderData ? match.context.href : undefined),
	head: ({ match, loaderData }) => pageHead(match.context.href, loaderData?.declaration.documentation.summary),
	component: () => <PackageReference article={Route.useLoaderData()} />,
});
