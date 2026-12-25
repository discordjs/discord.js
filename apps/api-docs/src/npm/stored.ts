import type { EntryPoint, PackageId } from '@graindoc/model';

export interface Source {
	id: PackageId;
	entryPoint?: EntryPoint;
}

export function storageKey({ id, entryPoint }: Source) {
	return JSON.stringify([id.ecosystem, id.name, id.version, entryPoint?.path, entryPoint?.conditions?.toSorted()]);
}

export function spec({ id }: Source) {
	return `npm:${id.name}@${id.version}` as const;
}

// One npm import resolves a single entry. Use what was extracted for an
// unspecified entry, while preserving explicit constraints from the URL.
export function resolvedEntry(requested: EntryPoint | undefined, saved?: { entryPoint: string; conditions: string[] }) {
	if (!saved || requested?.conditions || (requested && requested.path !== saved.entryPoint)) return requested;
	return { path: saved.entryPoint, conditions: saved.conditions };
}

// The worker pins each page to the file it opened. Retrying uses the
// original request, even when npm resolved a different default entry.
export interface StoredSource {
	file: string;
	request: Source;
	entryPoint?: EntryPoint;
}
