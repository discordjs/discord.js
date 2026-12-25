import type { EntryPoint, PackageId } from '@graindoc/model';
import type { NpmMetadata } from '@graindoc/npm';
import type { Release } from '../ui/lib/types';
import { createRelease, type ReleaseReader } from '../ui/release';
import { storageKey, type StoredSource } from './stored';
import { request } from './worker-client';

export function browserReader(stored: StoredSource): ReleaseReader {
	return {
		symbol: (id) => request((worker) => worker.symbol(stored, id)),
		async retryImport() {
			const result = await request((worker) => worker.importRelease(stored.request, 'retry'), 'fresh');
			const metadata: NpmMetadata | undefined = result.pkg.metadata;
			if (!metadata?.simplified) location.reload();
		},
		previewRows: (ids) => request((worker) => worker.previewRows(stored, ids)),
		typeView: (id, mode, depth) => request((worker) => worker.typeView(stored, id, mode, depth)),
	};
}

// Hover and expansion are stored reads. Only the package route can import.
export async function openRelease(
	id: PackageId,
	entryPoint?: EntryPoint,
	current?: { release: Release; entryPoint?: EntryPoint } | null,
) {
	const source = { id, entryPoint };
	if (current && storageKey({ id: current.release.id, entryPoint: current.entryPoint }) === storageKey(source))
		return current.release;
	const data = await request((worker) => worker.navigation(source));
	if (!data) throw new Error('Package is not stored in this browser');
	return createRelease(data, undefined, browserReader(data.stored)).release;
}
