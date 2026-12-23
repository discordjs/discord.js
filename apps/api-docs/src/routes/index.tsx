import { createFileRoute } from '@tanstack/react-router';
import { site } from '../catalog';
import { Reference } from '../components/reference';
import { cacheHeaders, pageHead } from './npm/-http';
import { getDeclaration } from './npm/@{-$scope}.$package.{-$version}/$symbol.$';
import { getPackage } from './npm/@{-$scope}.$package.{-$version}/route';

export const Route = createFileRoute('/')({
	loader: async () => {
		const href = site.homeReference;
		const { selected, latest } = site.requireRelease(href);
		const [packageData, { declaration, members }] = await Promise.all([
			getPackage({ data: href }),
			getDeclaration({ data: href }),
		]);
		return { href, latest, packageData, selected: { ...selected, id: declaration.id }, declaration, members };
	},
	headers: cacheHeaders,
	head: pageHead,
	component: Home,
});

function Home() {
	const { href, packageData, selected, declaration, members } = Route.useLoaderData();
	return (
		<Reference packageData={packageData} href={href} selected={selected} declaration={declaration} members={members} />
	);
}
