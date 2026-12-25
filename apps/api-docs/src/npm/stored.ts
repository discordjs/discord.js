import type { EntryPoint, PackageId } from '@graindoc/model';

export interface Source {
	id: PackageId;
	entryPoint?: EntryPoint;
}

export function storageKey({ id, entryPoint }: Source) {
	return JSON.stringify([id.ecosystem, id.name, id.version, entryPoint?.path, entryPoint?.conditions?.toSorted()]);
}

// Default only when the saved model identifies one exact entry. Advertised
// entry points may include variants that were never imported.
export function resolvedEntry(requested: EntryPoint | undefined, entries: EntryPoint[]) {
	const [saved] = entries;
	if (entries.length !== 1 || requested?.conditions || (requested && requested.path !== saved.path)) return requested;
	return saved;
}

// The worker pins each page to the file it opened. Retrying uses the
// original request, even when npm resolved a different default entry.
export interface StoredSource {
	file: string;
	request: Source;
	entryPoint?: EntryPoint;
}
