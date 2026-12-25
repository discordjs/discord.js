import { Declaration, Package, Visibility, eq, ne, select, type PackageQuery } from '@graindoc/aql';
import { validateReferenceHref } from '@graindoc/server/catalog';
import type { Pin } from '@graindoc/server/paths';
import { site } from './catalog.ts';

export const previewPageSize = 48;

export function validateRelease(href: string) {
	return site.requireRelease(validateReferenceHref(href));
}

export function releaseQuery({ pkg, latest }: { pkg: Pin; latest: boolean }) {
	const uri = `/npm/${pkg.name}/${latest ? 'latest' : pkg.version}`;
	return select(Package).where(eq(Package.alias, uri));
}

export function publicDeclarationsQuery(release: PackageQuery) {
	return select(Declaration)
		.from(release)
		.where(eq(Declaration.visibility, Visibility.Public), ne(Declaration.hidden, true));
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
