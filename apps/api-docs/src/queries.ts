import type { Reader } from '@graindoc/client/database';
import type { EntryPoint, PackageId } from '@graindoc/model';
import { validateReferenceHref } from '@graindoc/server/catalog';
import { site } from './catalog.ts';

export const previewPageSize = 48;

export function validateRelease(href: string) {
	return site.requireRelease(validateReferenceHref(href));
}

// Keep public URL lookup at Grain's default. Linked declarations and member
// previews can include internal releases, but never private or hidden symbols.
export const minimumRelease = 'internal';

export function spec(id: PackageId) {
	return `${id.name}@${id.version}`;
}

export function releaseQuery(db: Reader, id: PackageId, entryPoint?: EntryPoint) {
	const api = db.package(spec(id), entryPoint ?? { allEntries: true });
	return { db, api, id };
}
export type ReleaseQuery = ReturnType<typeof releaseQuery>;

type CatalogTarget = ReturnType<typeof validateRelease>;

export function catalogId({ pkg, latest }: CatalogTarget): PackageId {
	return { ecosystem: 'npm', name: pkg.name, version: latest ? 'latest' : pkg.version };
}

export function catalogRelease(db: Reader, target: CatalogTarget) {
	return releaseQuery(db, catalogId(target), target.selected.entryPoint ?? { path: target.pkg.entry });
}

function validateId(id: string) {
	if (typeof id !== 'string' || !id || id.length > 2_048) throw new Error('Invalid declaration ID');
	return id;
}

export function validateDeclarationId({ href, id }: { href: string; id: string }) {
	return { href: validateReferenceHref(href), id: validateId(id) };
}

export function validatePreview({ href, ids }: { href: string; ids: string[] }) {
	if (!Array.isArray(ids) || !ids.length || ids.length > previewPageSize) throw new Error('Invalid preview size');
	return { href: validateReferenceHref(href), ids: ids.map(validateId) };
}
