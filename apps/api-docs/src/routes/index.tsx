import { createFileRoute } from '@tanstack/react-router';
import { site } from '../catalog';
import { Header } from '../components/header';
import { Reference } from '../components/reference';
import { getArticle } from '../reference/article.functions';
import { getPackage } from '../reference/package.functions';
import { cacheHeaders, pageHead } from './npm/-http';

const href = site.homeReference;

export const Route = createFileRoute('/')({
	loader: async () => {
		const [packageData, article] = await Promise.all([getPackage({ data: href }), getArticle({ data: href })]);
		return { packageData, article };
	},
	headers: ({ loaderData }) => cacheHeaders(loaderData && href),
	head: ({ loaderData }) => pageHead(href, loaderData?.article.declaration.documentation.summary),
	component: Home,
});

function Home() {
	const { packageData, article } = Route.useLoaderData();
	return (
		<>
			<Header packageData={packageData} pathname={href.split('?')[0]} />
			<Reference href={href} packageData={packageData} article={article} />
		</>
	);
}
