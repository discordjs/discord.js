import { sqlite, type BrowserDatabase } from '@graindoc/client/browser';
import type { PackageId } from '@graindoc/model';
import type { TypeView } from '@graindoc/model/typescript';
import type { NpmMetadata } from '@graindoc/npm';
import { expose } from 'comlink';
import initSqlJs from 'sql.js';
import wasm from 'sql.js/dist/sql-wasm.wasm?url';
import { readArticle, readDeclaration } from '../article-query';
import { getPreviewRows } from '../members';
import { readPackage } from '../package-query';
import { releaseQuery, spec, type ReleaseQuery } from '../queries';
import type { Selection } from '../ui/lib/types';
import { resolvedEntry, type Source, type StoredSource, storageKey } from './stored';
import { storedTypeView } from './type-view';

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

function withRelease<Result>(
	{ file, request, entryPoint }: StoredSource,
	read: (release: ReleaseQuery) => Promise<Result>,
) {
	return withFile(file, (db) => read(releaseQuery(db, request.id, entryPoint)));
}

async function readNavigation(db: BrowserDatabase, source: Source, file: string) {
	const data = await readPackage(db, source.id);
	if (!data) return;
	const entryPoint = resolvedEntry(source.entryPoint, data.entries);
	return { ...data, stored: { file, request: source, entryPoint } };
}

// A retry can promote a basic import. Never overwrite a file that an open
// page may still be using, even if extraction falls back to basic again.
async function storedRelease(source: Source, retry = false) {
	const key = storageKey(source);
	const open = (file: string) => withFile(file, (db) => readNavigation(db, source, file));
	const complete = await open(key);
	if (complete || retry) return complete;
	return open('basic:' + key);
}

function importRelease(source: Source, mode: 'open' | 'retry' = 'open') {
	const key = storageKey(source);
	async function prepare() {
		const saved = await storedRelease(source, mode === 'retry');
		if (saved) return saved;
		const { extract } = await import('@graindoc/npm');
		const model = await extract(spec(source.id), source.entryPoint);
		const metadata = model.packages[0].extensions?.['grain.npm'] as NpmMetadata | undefined;
		const file = metadata?.simplified ? 'basic:' + key : key;
		return withFile(file, async (db) => {
			const existing = await readNavigation(db, source, file);
			if (existing) return existing;
			await db.save(model);
			const result = await readNavigation(db, source, file);
			if (!result) throw new Error('The imported package could not be read.');
			return result;
		});
	}
	return navigator.locks ? navigator.locks.request('import:' + key, prepare) : prepare();
}

const api = {
	async resolve(id: PackageId) {
		const { resolveNpmRelease } = await import('@graindoc/npm');
		return resolveNpmRelease(id);
	},
	importRelease,
	navigation: storedRelease,
	article(source: StoredSource, selected: Selection) {
		return withRelease(source, (release) => readArticle(release, selected));
	},
	symbol(source: StoredSource, id: string) {
		return withRelease(source, (release) => readDeclaration(release, id));
	},
	previewRows(source: StoredSource, ids: string[]) {
		return withRelease(source, (release) => getPreviewRows(release, ids));
	},
	typeView(source: StoredSource, id: string, mode: TypeView, depth: number) {
		return withRelease(source, (release) => storedTypeView(release, id, mode, depth));
	},
};

export type NpmApi = typeof api;
expose(api);
