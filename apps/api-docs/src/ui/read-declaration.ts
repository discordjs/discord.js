import type { Symbol } from '@graindoc/model';
import { use } from 'react';
import type { PackageView } from './lib/types';

// React needs the same promise on a Suspense retry. Only linked or external
// declarations need to load. The route already returned the article and members.
const requests = new WeakMap<PackageView, Map<string, Promise<Symbol | undefined>>>();

export function readDeclaration(view: PackageView, id: string) {
	const loaded = view.loaded?.get(id);
	if (loaded) return loaded;
	let pending = requests.get(view);
	if (!pending) {
		pending = new Map();
		requests.set(view, pending);
	}
	let request = pending.get(id);
	if (!request) {
		request = view.symbol(id);
		pending.set(id, request);
		request.catch(() => pending.delete(id));
	}
	return use(request);
}
