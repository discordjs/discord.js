import { createFileRoute } from '@tanstack/react-router';
import { site } from '../../catalog';
import { ExternalPackage, Reference } from '../../components/reference';
import { grainHref } from '../../reference/uri';
import { declarationQuery } from './-declaration';
import { cacheHeaders, pageHead } from './-http';
import { Route as PackageRoute } from './@{-$scope}.$package.{-$version}';

export const Route = createFileRoute('/npm/@{-$scope}/$package/{-$version}/$symbol/$')({
	// Without a version, the final segment belongs to the package overview.
	params: { parse: (params) => ('version' in params && params.version ? params : false) },
	ssr: ({ location }) => !!site.target(grainHref(location.href)).pkg,
	loaderDeps: ({ search }) => search,
	loader: async ({ location }) => {
		const href = grainHref(location.href);
		if (!site.target(href).pkg) return { href };
		return declarationQuery({ data: href });
	},
	headers: cacheHeaders,
	head: pageHead,
	component: SymbolArticle,
});

function SymbolArticle() {
	const packageData = PackageRoute.useLoaderData();
	const data = Route.useLoaderData();
	if (!packageData || !('selected' in data)) return <ExternalPackage href={data.href} />;
	return <Reference {...data} {...packageData} />;
}
