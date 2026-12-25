import { createFileRoute } from '@tanstack/react-router';
import { cacheHeaders, pageHead } from '~/routes/npm/-http';
import { loadArticle, PackageReference } from './-reference';

export const Route = createFileRoute('/npm/@{-$scope}/$package/{-$version}/')({
	loaderDeps: ({ search }) => search,
	loader: loadArticle,
	headers: ({ match }) => cacheHeaders(match.context.href),
	head: ({ match }) => pageHead(match.context.href),
	component: () => <PackageReference article={Route.useLoaderData()} />,
});
