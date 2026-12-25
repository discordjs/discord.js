import { getArticle } from '~/article.functions';
import type { Source } from '~/npm/stored';
import { request } from '~/npm/worker-client';
import type { PackageData } from '~/package.functions';
import type { Article, Selection } from '~/ui/lib/types';
import { Reference } from '~/ui/reference';
import { Route as PackageRoute } from './route';

interface Loader {
	context: { href: string; selected: Selection; source?: Source };
	parentMatchPromise: Promise<{ loaderData?: PackageData }>;
}

export async function loadArticle({ context, parentMatchPromise }: Loader) {
	const { href, selected, source } = context;
	if (!source) return selected.path.length ? getArticle({ data: href }) : undefined;
	if (!selected.path.length && !selected.id) return;

	// Server queries can run in parallel. Browser articles need the exact
	// revision the package loader opened, including a possible first import.
	const { loaderData } = await parentMatchPromise;
	const stored = loaderData?.stored;
	if (stored) return (await request((worker) => worker.article(stored, selected))) ?? undefined;
}

export function PackageReference({ article }: { article?: Article }) {
	const { href } = PackageRoute.useRouteContext();
	const packageData = PackageRoute.useLoaderData();
	return <Reference href={href} packageData={packageData} article={article} />;
}
