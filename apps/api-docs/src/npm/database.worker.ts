import { Declaration, Package, inArray, select } from '@graindoc/aql';
import { sqlite, type BrowserDatabase } from '@graindoc/client/browser';
import type { PackageId } from '@graindoc/model';
import type { TypeView } from '@graindoc/model/typescript';
import type { NpmMetadata } from '@graindoc/npm';
import { expose } from 'comlink';
import initSqlJs from 'sql.js';
import wasm from 'sql.js/dist/sql-wasm.wasm?url';
import { readArticle, readDeclaration } from '../article-query';
import { readPackage } from '../package-query';
import { publicDeclarationsQuery } from '../queries';
import type { Selection } from '../ui/lib/types';
import { resolvedEntry, type Source, type StoredSource, spec, storageKey } from './stored';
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

async function navigation(source: Source, file: string) {
	return withFile(file, async (db) => {
		if (!(await db.get(exists))) return;
		return readNavigation(db, source, file);
	});
}

async function readNavigation(db: BrowserDatabase, source: Source, file: string) {
	const data = await readPackage(db, release);
	const entryPoint = resolvedEntry(source.entryPoint, data.exports[0]);
	return { ...data, stored: { file, request: source, entryPoint } };
}

// A retry can promote a basic import. Never overwrite a file that an open
// page may still be using, even if extraction falls back to basic again.
async function storedRelease(source: Source, retry = false) {
	const key = storageKey(source);
	const complete = await navigation(source, key);
	if (complete || retry) return complete;
	return navigation(source, 'basic:' + key);
}

function importRelease(source: Source, mode: 'open' | 'retry' = 'open') {
	const key = storageKey(source);
	async function prepare() {
		const saved = await storedRelease(source, mode === 'retry');
		if (saved) return saved;
		const { extract } = await import('@graindoc/npm');
		const model = await extract(spec(source), source.entryPoint);
		const metadata = model.packages[0].extensions?.['grain.npm'] as NpmMetadata | undefined;
		const file = metadata?.simplified ? 'basic:' + key : key;
		return withFile(file, async (db) => {
			if (!(await db.get(exists))) await db.save(model);
			return readNavigation(db, source, file);
		});
	}
	return navigator.locks ? navigator.locks.request('import:' + key, prepare) : prepare();
}

const api = {
	async resolve(id: PackageId) {
		const { createNpmDatabase } = await import('@graindoc/npm');
		return createNpmDatabase([id]).get(release);
	},
	importRelease,
	navigation: storedRelease,
	article(source: StoredSource, selected: Selection) {
		return withFile(source.file, (db) => readArticle(db, release, { ...selected, entryPoint: source.entryPoint }));
	},
	symbol(source: StoredSource, id: string) {
		return withFile(source.file, (db) => readDeclaration(db, release, id));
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
		return withFile(source.file, (db) => storedTypeView(db, source.request.id, id, mode, depth));
	},
};

export type NpmApi = typeof api;
expose(api);
