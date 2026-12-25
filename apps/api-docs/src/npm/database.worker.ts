import { Declaration, Package, eq, inArray, select } from '@graindoc/aql';
import { sqlite, type BrowserDatabase } from '@graindoc/client/browser';
import type { PackageId } from '@graindoc/model';
import type { TypeView } from '@graindoc/model/typescript';
import type { NpmMetadata } from '@graindoc/npm';
import { expose } from 'comlink';
import initSqlJs from 'sql.js';
import wasm from 'sql.js/dist/sql-wasm.wasm?url';
import { toDeclaration } from '../client-notes';
import { getMembers } from '../members';
import { readPackage } from '../package-query';
import { publicDeclarationsQuery } from '../queries';
import type { Selection } from '../ui/lib/types';
import { findDeclaration, type Source, type StoredSource, spec, storageKey } from './stored';
import { storedTypeView } from './type-view';

const release = select(Package);
let engine: ReturnType<typeof initSqlJs> | undefined;
async function sqlEngine() {
	try {
		engine ??= initSqlJs({ locateFile: () => wasm });
		return await engine;
	} catch (error) {
		engine = undefined;
		throw error;
	}
}

// Each immutable release and entry has its own SQLite image. Reopen after
// taking the lock so a concurrent tab can finish publishing its import.
async function withFile<Result>(name: string, run: (db: BrowserDatabase) => Promise<Result>) {
	const db = await sqlite('discord-api-v1:' + name, await sqlEngine());
	try {
		return await run(db);
	} finally {
		await db.close();
	}
}

const exists = select({ name: Package.name }).from(release);

// Complete and simplified models have the same npm identity. Never replace
// one in place. A failed upgrade leaves the previous offline copy readable.
function importRelease(source: Source, mode: 'open' | 'retry' = 'open') {
	const key = storageKey(source);
	const prepare = () =>
		withFile(key, async (db) => {
			if (await db.get(exists)) return readPackage(db, release);
			return withFile('basic:' + key, async (basic) => {
				const cached = await basic.get(exists);
				if (cached && mode === 'open') return readPackage(basic, release);
				const { extract } = await import('@graindoc/npm');
				const model = await extract(spec(source), source.entryPoint);
				const metadata = model.packages[0].extensions?.['grain.npm'] as NpmMetadata | undefined;
				const target = metadata?.simplified ? basic : db;
				if (target === db || !cached) await target.save(model);
				return readPackage(target, release);
			});
		});
	return navigator.locks ? navigator.locks.request('import:' + key, prepare) : prepare();
}

async function declaration(db: BrowserDatabase, id: string) {
	const visible = publicDeclarationsQuery(release);
	const row = await db.get(visible.where(eq(Declaration.id, id)));
	return row && toDeclaration(row);
}

const api = {
	async resolve(id: PackageId) {
		const { createNpmDatabase } = await import('@graindoc/npm');
		return createNpmDatabase([id]).get(release);
	},
	importRelease,
	navigation(source: Source) {
		const key = storageKey(source);
		return withFile(key, async (db) =>
			(await db.get(exists))
				? readPackage(db, release)
				: withFile('basic:' + key, (basic) => readPackage(basic, release)),
		);
	},
	article(source: StoredSource, selected: Selection) {
		return withFile(source.file, async (db) => {
			const id = await findDeclaration(db, source, selected);
			if (!id) return;
			const owner = await declaration(db, id);
			if (!owner) return;
			return { declaration: owner, members: await getMembers(db, release, owner) };
		});
	},
	symbol(source: StoredSource, id: string) {
		return withFile(source.file, (db) => declaration(db, id));
	},
	previewRows(source: StoredSource, ids: string[]) {
		return withFile(source.file, async (db) => {
			const query = select({
				id: Declaration.id,
				name: Declaration.name,
				kind: Declaration.kind,
				signature: Declaration.signature,
				source: Declaration.source,
			}).from(publicDeclarationsQuery(release));
			const rows = await db.all(query.where(inArray(Declaration.id, ids)));
			const byId = new Map(
				rows.map(({ signature, ...row }) => [row.id, { ...row, signature: { text: signature.text } }]),
			);
			return ids.map((id) => byId.get(id));
		});
	},
	typeView(source: StoredSource, id: string, mode: TypeView, depth: number) {
		return withFile(source.file, (db) => storedTypeView(db, source.id, id, mode, depth));
	},
};

export type NpmApi = typeof api;
expose(api);
