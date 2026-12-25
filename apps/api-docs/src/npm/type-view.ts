import { Declaration, Package, inArray, select } from '@graindoc/aql';
import type { Reader } from '@graindoc/client/database';
import type { PackageId, Symbol } from '@graindoc/model';
import type { TypeView } from '@graindoc/model/typescript';
import { publicDeclarationsQuery } from '../queries';

// Load only the linked declarations needed by the display transform. Keep the stored model unchanged.
export async function storedTypeView(db: Reader, pkg: PackageId, id: string, mode: TypeView, depth: number) {
	const visible = publicDeclarationsQuery(select(Package));
	const symbols = new Map<string, Symbol>();
	let ids = [id];
	let parents: string[] = [];
	for (let level = 0; level <= 8 && (ids.length || parents.length); level++) {
		const limit = 2_049 - symbols.size;
		const reads = [];
		if (ids.length) reads.push(db.all(visible.where(inArray(Declaration.id, ids)).limit(limit)));
		if (parents.length) reads.push(db.all(visible.where(inArray(Declaration.parent, parents)).limit(limit)));
		const next = new Set<string>();
		parents = [];
		for (const { symbolId, package: source, ...row } of (await Promise.all(reads)).flat()) {
			if (symbols.has(row.id)) continue;
			if (symbols.size >= 2_048) throw new Error('Type view exceeds 2,048 declarations');
			symbols.set(row.id, row);
			if (row.kind === 'interface') parents.push(row.id);
			for (const { reference } of row.signature.excerpt_references ?? []) {
				if (reference.target) next.add(reference.target);
			}
		}
		ids = [...next].filter((key) => !symbols.has(key));
	}
	const { typeView } = await import('@graindoc/wasm');
	const model = { id: pkg, language: 'typescript', symbols: [...symbols.values()], exports: [] };
	return typeView({ format_version: 1, packages: [model] }, id, { mode, depth });
}
