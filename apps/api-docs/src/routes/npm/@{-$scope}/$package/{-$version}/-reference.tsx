import type { NpmSource } from '@graindoc/npm/store';
import { getArticle } from '~/article.functions';
import { store } from '~/npm/worker-client';
import type { PackageData } from '~/package.functions';
import type { Article, Selection } from '~/ui/lib/types';
import { Reference } from '~/ui/reference';
import { Route as PackageRoute } from './route';

interface Loader {
	context: { href: string; selected: Selection; reader: { kind: 'server' } | { kind: 'browser'; source: NpmSource } };
	parentMatchPromise: Promise<{ loaderData?: PackageData }>;
}

export async function loadArticle({ context, parentMatchPromise }: Loader) {
	const { href, selected, reader } = context;
	if (!selected.path.length && !selected.id) return;
	if (reader.kind === 'server') return getArticle({ data: href });

	// Server queries can run in parallel. Browser articles need the exact
	// revision the package loader opened, including a possible first import.
	const { loaderData } = await parentMatchPromise;
	const stored = loaderData?.stored;
	if (!stored) return;
	const article = await store.getArticle(stored, selected);
	return article?.status === 'found' ? article : undefined;
}

export function PackageReference({ article }: { article?: Article }) {
	const { href } = PackageRoute.useRouteContext();
	const packageData = PackageRoute.useLoaderData();
	return <Reference href={href} packageData={packageData} article={article} />;
}
