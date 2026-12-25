import type { EntryPoint, PackageId } from '@graindoc/model';
import type { NpmMetadata } from '@graindoc/npm';
import type { PackageData } from '../package.functions';
import type { Article, Release } from '../ui/lib/types';
import { createRelease } from '../ui/release';
import { storageKey, storedSource, type Source } from './stored';
import { request } from './worker-client';

export function browserRelease(source: Source, data: PackageData, article: Article | undefined) {
	const stored = storedSource(source, data);
	const page = createRelease(data, article, (id) => request((worker) => worker.symbol(stored, id)));
	const release: Release = {
		...page.release,
		async retryImport() {
			const result = await request((worker) => worker.importRelease(source, 'retry'), 'fresh');
			const metadata: NpmMetadata | undefined = result.pkg.metadata;
			if (!metadata?.simplified) location.reload();
		},
		view: { ...page.release.view, previewRows: (ids) => request((worker) => worker.previewRows(stored, ids)) },
		typeView: (id, mode, depth) => request((worker) => worker.typeView(stored, id, mode, depth)),
	};
	return { ...page, release };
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
	return browserRelease(source, data, undefined).release;
}
