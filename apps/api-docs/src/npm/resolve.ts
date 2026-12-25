import { redirect } from '@tanstack/react-router';
import { address, exactVersion, fromSegments, packageHref } from '../ui/lib/address';
import { specifier } from '../ui/lib/search';
import { resourceUri } from '../uri';
import { request } from './worker-client';

// Resolve old /open links and npm tags without a redirect service.
async function resolveLocation({ pathname, searchParams: params }: URL) {
	if (['/', '/history', '/bookmarks'].includes(pathname)) return;
	const open = pathname === '/open';
	if (open ? (params.get('registry') ?? 'npm') !== 'npm' : !pathname.startsWith('/npm/')) return '/';
	const name = params.get('package') ?? '';
	const requested = open
		? params.has('version')
			? address(name, params.get('version'))
			: specifier(name)
		: fromSegments(pathname.split('/').slice(2));
	if (!requested) return '/?invalid=1';
	if (!open && exactVersion(requested.version)) return;
	try {
		const id = await request((worker) => worker.resolve(requested));
		if (!id) return '/?invalid=1';
		const query = new URLSearchParams(params);
		for (const key of ['registry', 'package', 'version']) query.delete(key);
		return packageHref(id) + (query.size ? '?' + query : '');
	} catch {
		return '/?invalid=1&q=' + encodeURIComponent(requested.name);
	}
}

export async function resolveRelease(uri: string): Promise<never> {
	const href = await resolveLocation(new URL(uri, 'https://docs.invalid'));
	throw redirect({ href: resourceUri(href || '/'), replace: true });
}
