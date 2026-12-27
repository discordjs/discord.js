import type { Symbol as ApiSymbol } from '@graindoc/model';
import { site } from '../../catalog';
import { toDeclaration } from '../../client-notes';

export function pageHead(href: string, declaration?: ApiSymbol) {
	const { id, selected } = site.target(href);
	const title = [selected.path.join('.'), id?.name, 'API Reference'].filter(Boolean).join(' · ');
	const summary = declaration && id ? toDeclaration(id.name, declaration).documentation.summary : undefined;
	const description = summary?.trim().replace(/\s+/g, ' ').slice(0, 200);
	return { meta: description ? [{ title }, { name: 'description', content: description }] : [{ title }] };
}

export function cacheHeaders(href?: string): Record<string, string> {
	const target = href ? site.target(href) : undefined;
	if (!target?.pkg) return { 'Cache-Control': 'private, no-store' };
	return releaseHeaders(target.latest);
}

export function releaseHeaders(latest: boolean) {
	// Cloudflare disables stale-while-revalidate when s-maxage is present.
	return {
		'Cache-Control': 'public, max-age=0',
		'CDN-Cache-Control': latest
			? 'public, max-age=300, stale-while-revalidate=300'
			: 'public, max-age=31536000, stale-while-revalidate=86400',
	};
}
