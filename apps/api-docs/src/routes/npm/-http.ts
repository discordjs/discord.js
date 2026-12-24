import { site } from '../../catalog';

export function pageHead(href: string, summary?: string) {
	const { id, selected } = site.target(href);
	const title = [selected.path.join('.'), id?.name, 'API Reference'].filter(Boolean).join(' · ');
	const description = summary?.trim().replace(/\s+/g, ' ').slice(0, 200);
	return { meta: description ? [{ title }, { name: 'description', content: description }] : [{ title }] };
}

export function cacheHeaders(href?: string) {
	const target = href ? site.target(href) : undefined;
	if (!target?.pkg) return { 'Cache-Control': 'private, no-store' };
	return { 'Cache-Control': releaseCacheControl(target.latest) };
}

export function releaseCacheControl(latest: boolean) {
	return latest
		? 'public, max-age=0, s-maxage=300, stale-while-revalidate=300'
		: 'public, max-age=0, s-maxage=31536000';
}
