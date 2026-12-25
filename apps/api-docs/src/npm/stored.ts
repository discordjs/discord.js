import type { Reader } from '@graindoc/client/database';
import type { EntryPoint, PackageId } from '@graindoc/model';
import type { NpmMetadata } from '@graindoc/npm';
import type { PackageData } from '../package.functions';
import { chooseDeclaration } from '../selection.ts';
import type { Selection } from '../ui/lib/types';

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

// Keep the revision that supplied navigation, even if another tab upgrades it.
export function storedSource(source: Source, data: PackageData) {
	const metadata: NpmMetadata | undefined = data.pkg.metadata;
	const file = (metadata?.simplified ? 'basic:' : '') + storageKey(source);
	return { file, id: source.id, entryPoint: resolvedEntry(source.entryPoint, data.exports[0]) };
}
export type StoredSource = ReturnType<typeof storedSource>;

// An export can have multiple bindings, and each binding can have overloads.
export async function findDeclaration(
	db: Reader,
	source: Source,
	selected: Pick<Selection, 'path' | 'id' | 'kind' | 'overload'>,
) {
	const { path, id } = selected;
	if (!path.length) return id;

	const api = db.package(spec(source), source.entryPoint);
	const choices = (path: string[]) =>
		db.all(
			api.exports.where({ path }).select({
				declarations: { id: true, kind: true, overload: true },
			}),
		);
	let rows = await choices(path);
	if (!rows.length && path[0] !== 'export=') rows = await choices(['export=', ...path]);

	// Each row is a distinct binding, including its entry conditions.
	const choicesByBinding = rows.flatMap(({ declarations }, symbolId) =>
		declarations.map((item) => ({ ...item, symbolId })),
	);
	return chooseDeclaration(choicesByBinding, selected)?.id;
}
