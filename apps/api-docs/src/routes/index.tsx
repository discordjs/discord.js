import { createFileRoute } from '@tanstack/react-router';
import { site } from '../catalog';
import { Reference } from '../components/reference';
import { declarationQuery } from './npm/-declaration';
import { cacheHeaders, pageHead } from './npm/-http';
import { packageQuery } from './npm/-package';

export const Route = createFileRoute('/')({
	loader: async () => {
		const data = site.homeReference;
		const [packageData, article] = await Promise.all([packageQuery({ data }), declarationQuery({ data })]);
		return { ...article, ...packageData };
	},
	headers: cacheHeaders,
	head: pageHead,
	component: Home,
});
function Home() {
	return <Reference {...Route.useLoaderData()} />;
}
