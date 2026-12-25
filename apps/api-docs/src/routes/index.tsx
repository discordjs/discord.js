import { createFileRoute } from '@tanstack/react-router';
import { getArticle } from '../article.functions';
import { site } from '../catalog';
import { getPackage } from '../package.functions';
import { Header } from '../ui/header';
import { Reference } from '../ui/reference';
import { cacheHeaders, pageHead } from './npm/-http';

const href = site.homeReference;

export const Route = createFileRoute('/')({
	loader: async () => {
		const [packageData, article] = await Promise.all([getPackage({ data: href }), getArticle({ data: href })]);
		return { packageData, article };
	},
	headers: ({ loaderData }) => cacheHeaders(loaderData && href),
	head: ({ loaderData }) => pageHead(href, loaderData?.article?.declaration.documentation.summary),
	component: Home,
});

function Home() {
	const { packageData, article } = Route.useLoaderData();
	return (
		<>
			<Header packageData={packageData} />
			<Reference href={href} packageData={packageData} article={article} />
		</>
	);
}
