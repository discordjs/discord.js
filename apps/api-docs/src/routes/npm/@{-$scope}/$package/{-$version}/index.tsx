import { createFileRoute } from '@tanstack/react-router';
import { cacheHeaders, pageHead } from '~/routes/npm/-http';
import { ExternalPackage } from '~/ui/external-package';
import { Reference } from '~/ui/reference';
import { Route as PackageRoute } from './route';

export const Route = createFileRoute('/npm/@{-$scope}/$package/{-$version}/')({
	headers: ({ match }) => cacheHeaders(match.context.href),
	head: ({ match }) => pageHead(match.context.href),
	component: Overview,
});

function Overview() {
	const { href } = Route.useRouteContext();
	const packageData = PackageRoute.useLoaderData();
	if (!packageData) return <ExternalPackage href={href} />;
	return <Reference href={href} packageData={packageData} />;
}
