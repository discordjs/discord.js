import type { EntryPoint, PackageId } from '@graindoc/model';
import { sameNpmSource, type StoredNpmRelease } from '@graindoc/npm/store';
import type { Release } from '../ui/lib/types';
import { createRelease, type ReleaseReader } from '../ui/release';
import { store } from './worker-client';

export function browserReader(stored: StoredNpmRelease): ReleaseReader {
	return {
		symbol: (id) => store.getDeclaration(stored, id),
		async retryImport() {
			const result = await store.retryImport(stored.request);
			if (!result.simplified) location.reload();
		},
		previewRows: (ids) => store.getPreviews(stored, ids),
		typeView: (id, mode, depth) => store.typeView(stored, id, { mode, depth }),
	};
}

// Hover and expansion are stored reads. Only the package route can import.
export async function openRelease(
	id: PackageId,
	entryPoint?: EntryPoint,
	current?: { release: Release; entryPoint?: EntryPoint } | null,
) {
	const source = { id, entryPoint };
	if (current && sameNpmSource({ id: current.release.id, entryPoint: current.entryPoint }, source))
		return current.release;
	const data = await store.navigation(source);
	if (!data) throw new Error('Package is not stored in this browser');
	return createRelease(data, undefined, browserReader(data.stored)).release;
}
