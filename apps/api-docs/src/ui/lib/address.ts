import type { EntryPoint } from '@graindoc/model';
import { exactVersion, npmAddress as address, validEntry } from '@graindoc/npm/address';
import type { Query, PackageKey, Selection } from './types';

export type Registry = 'npm';
export function registryOf(key: unknown) {
	return key === 'npm' ? 'npm' : undefined;
}
export function docsRegistry(path: string) {
	return path.startsWith('/npm/') ? 'npm' : undefined;
}
export { address, exactVersion };

export function fromSegments(parts: string[], registry: string = 'npm') {
	if (!parts?.length) return undefined;
	let decoded;
	try {
		decoded = parts.map(decodeURIComponent);
	} catch {
		return undefined;
	}
	if (registry === 'npm' && decoded[0].startsWith('@')) {
		return decoded.length === 3 ? address(`${decoded[0]}/${decoded[1]}`, decoded[2]) : undefined;
	}
	return decoded.length === 2 ? address(decoded[0], decoded[1], registry) : undefined;
}

export function packageHref(id: PackageKey, options: Partial<Selection> = {}) {
	const path = [...id.name.split('/'), id.version]
		.map((piece) => encodeURIComponent(piece).replace(/^%40/, '@'))
		.join('/');
	const query = new URLSearchParams();
	if (options.entryPoint && (options.entryPoint.path !== '.' || options.entryPoint.conditions?.length)) {
		query.set('entry', options.entryPoint.path);
		for (const condition of options.entryPoint.conditions ?? []) query.append('condition', condition);
	}
	for (const piece of options.path ?? []) query.append('symbol', piece);
	if (options.id) query.set('id', options.id);
	if (options.kind) query.set('kind', options.kind);
	if (options.overload) query.set('overload', String(options.overload));
	if (options.search) query.set('q', options.search);
	if (options.page && options.page > 1) query.set('page', String(options.page));
	const registry = registryOf(id.ecosystem) ?? 'npm';
	if (!exactVersion(id.version, registry)) {
		query.set('registry', registry);
		query.set('package', id.name);
		query.set('version', id.version);
		return `/open?${query}`;
	}
	return `/${registry}/${path}${query.size ? `?${query}` : ''}`;
}

const list = (value: Query[string]) => (Array.isArray(value) ? value : value ? [value] : []);

export function selection(query: Query) {
	const conditions = [...new Set(list(query.condition).filter((value) => /^[a-z0-9_.-]{1,64}$/i.test(value)))].sort();
	const entryPoint: EntryPoint | undefined = validEntry(query.entry)
		? { path: query.entry, conditions: conditions.length ? conditions : undefined }
		: undefined;
	const path = list(query.symbol)
		.slice(0, 32)
		.filter((piece) => piece.length <= 256);
	const page = typeof query.page === 'string' && /^\d{1,5}$/.test(query.page) ? Math.max(1, Number(query.page)) : 1;
	return {
		entryPoint,
		path,
		page,
		search: typeof query.q === 'string' ? query.q.trim().slice(0, 96) : '',
		id: typeof query.id === 'string' && query.id.length <= 1_024 ? query.id : undefined,
		kind: typeof query.kind === 'string' ? query.kind : undefined,
		overload:
			typeof query.overload === 'string' && /^\d{1,6}$/.test(query.overload) ? Number(query.overload) : undefined,
	};
}
