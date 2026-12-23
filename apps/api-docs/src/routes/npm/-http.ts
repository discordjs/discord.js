import { site } from '../../catalog';
import type { ReferenceProps } from '../../components/reference';

interface PageContext {
	loaderData?: Pick<ReferenceProps, 'href' | 'article'>;
}

export function pageHead({ loaderData }: PageContext) {
	const { id, selected } = site.target(loaderData?.href ?? '/');
	const title = [selected.path.join('.'), id?.name, 'API Reference'].filter(Boolean).join(' · ');
	const description = loaderData?.article?.declaration.documentation.summary.trim().replace(/\s+/g, ' ').slice(0, 200);
	return { meta: description ? [{ title }, { name: 'description', content: description }] : [{ title }] };
}

export function cacheHeaders({ loaderData }: PageContext): Record<string, string> {
	const target = loaderData && site.target(loaderData.href);
	if (!target?.pkg) return { 'Cache-Control': 'private, no-store' };
	return {
		'Cache-Control': target.latest
			? 'public, max-age=0, s-maxage=300, stale-while-revalidate=300'
			: 'public, max-age=0, s-maxage=31536000',
	};
}
