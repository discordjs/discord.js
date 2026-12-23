import { site } from '../../catalog';

type Metadata = { href: string; latest?: boolean; declaration?: { documentation: { summary: string } } | null };
export function pageHead({ loaderData }: { loaderData?: Metadata }) {
	const { id, selected } = site.target(loaderData?.href ?? '/');
	const title = [selected.path.join('.'), id?.name, 'API Reference'].filter(Boolean).join(' · ');
	const description = loaderData?.declaration?.documentation.summary.trim().replace(/\s+/g, ' ').slice(0, 200);
	return { meta: description ? [{ title }, { name: 'description', content: description }] : [{ title }] };
}

export function cacheHeaders({ loaderData: data }: { loaderData?: Metadata }): Record<string, string> {
	if (data?.latest === undefined) return { 'Cache-Control': 'private, no-store' };
	return {
		'Cache-Control': data.latest
			? 'public, max-age=0, s-maxage=300, stale-while-revalidate=300'
			: 'public, max-age=0, s-maxage=31536000',
	};
}
