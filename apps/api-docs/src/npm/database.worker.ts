import { createNpmStore, type NpmSource, type StoredNpmRelease } from '@graindoc/npm/store';
import { expose } from 'comlink';
import { readArticle, readDeclaration } from '../article-query';
import { getPreviewRows } from '../members';
import { minimumRelease } from '../queries';
import type { Selection } from '../ui/lib/types';

const store = createNpmStore({ name: 'discord-api-v1', minimumRelease });

async function navigation(stored: StoredNpmRelease) {
	const data = await store.read(stored, (reader) => reader.getPackageIndex(), { allEntries: true });
	if (!data) throw new Error('Package is not stored in this browser');
	return { ...data, stored };
}

const api = {
	async importRelease(source: NpmSource) {
		return navigation(await store.import(source));
	},
	retryImport(source: NpmSource) {
		return store.import(source, { retry: true });
	},
	async navigation(source: NpmSource) {
		const stored = await store.find(source);
		return stored && navigation(stored);
	},
	article(source: StoredNpmRelease, selected: Selection) {
		return store.read(source, (reader) => readArticle(reader, source.request.id.name, selected));
	},
	symbol(source: StoredNpmRelease, id: string) {
		return store.read(source, (reader) => readDeclaration(reader, source.request.id.name, id));
	},
	previewRows(source: StoredNpmRelease, ids: string[]) {
		return store.read(source, (reader) => getPreviewRows(reader, ids));
	},
	typeView: store.typeView,
};

export type NpmApi = typeof api;
expose(api);
