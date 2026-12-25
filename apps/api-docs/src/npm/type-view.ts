import type { Symbol } from '@graindoc/model';
import type { TypeView } from '@graindoc/model/typescript';
import { minimumRelease, type ReleaseQuery } from '../queries.ts';

const maxDeclarations = 2_048;

function checkSize(count: number) {
	if (count > maxDeclarations) throw new Error('Type view exceeds 2,048 declarations');
}

function linkedIds(symbol: Symbol) {
	return symbol.signature.excerpt_references?.flatMap(({ reference }) => reference.target ?? []) ?? [];
}

// Load the local type graph one level at a time. Ask for one extra row so
// oversized types fail explicitly instead of showing a truncated expansion.
export async function storedTypeView({ db, api, id: pkg }: ReleaseQuery, id: string, mode: TypeView, depth: number) {
	const symbols = new Map<string, Symbol>();
	let ids = [id];
	let parents: string[] = [];
	for (let level = 0; level <= 8 && (ids.length || parents.length); level++) {
		const limit = maxDeclarations + 1 - symbols.size;
		checkSize(symbols.size + ids.length);
		const [targets, children] = await Promise.all([
			ids.length ? db.all(api.declarations.where({ ids, minimumRelease }).select()) : [],
			parents.length ? db.all(api.declarations.where({ parent: parents, minimumRelease, limit }).select()) : [],
		]);
		checkSize(symbols.size + children.length);
		const added: Symbol[] = [];
		for (const row of [...targets, ...children]) {
			if (!row || symbols.has(row.id)) continue;
			symbols.set(row.id, row);
			added.push(row);
		}
		checkSize(symbols.size);
		parents = added.filter((row) => row.kind === 'interface').map((row) => row.id);
		ids = [...new Set(added.flatMap(linkedIds))].filter((key) => !symbols.has(key));
	}
	const { typeView } = await import('@graindoc/wasm');
	const model = { id: pkg, language: 'typescript', symbols: [...symbols.values()], exports: [] };
	return typeView({ format_version: 1, packages: [model] }, id, { mode, depth });
}
