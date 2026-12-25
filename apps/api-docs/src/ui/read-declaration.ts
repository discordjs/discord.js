import type { Symbol } from '@graindoc/model';
import { use } from 'react';
import type { PackageView } from './lib/types';

// React needs the same promise on a Suspense retry. Only linked or external
// declarations need to load. The route already returned the article and members.
const requests = new WeakMap<PackageView, Map<string, Promise<Symbol | undefined>>>();

export function readDeclaration(view: PackageView, id: string) {
	let pending = requests.get(view);
	if (!pending) {
		pending = new Map();
		requests.set(view, pending);
	}
	async function load() {
		try {
			return await view.symbol(id);
		} catch (error) {
			pending?.delete(id);
			throw error;
		}
	}
	if (!pending.has(id)) pending.set(id, load());
	return use(pending.get(id)!);
}
