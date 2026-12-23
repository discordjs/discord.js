import { createFileRoute } from '@tanstack/react-router';
import { site } from '../catalog';
import { Reference } from '../components/reference';
import { cacheHeaders, pageHead } from './npm/-http';
import { getArticle } from './npm/@{-$scope}.$package.{-$version}/$symbol.$';
import { getPackage } from './npm/@{-$scope}.$package.{-$version}/route';

export const Route = createFileRoute('/')({
	loader: async () => {
		const href = site.homeReference;
		const [packageData, article] = await Promise.all([getPackage({ data: href }), getArticle({ data: href })]);
		return { href, packageData, article };
	},
	headers: cacheHeaders,
	head: pageHead,
	component: Home,
});

function Home() {
	const { href, packageData, article } = Route.useLoaderData();
	return <Reference href={href} packageData={packageData} article={article} />;
}
