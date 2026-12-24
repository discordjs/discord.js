import { Declaration, Package, Visibility, eq, ne, select, type PackageQuery } from '@graindoc/aql';
import { validateReferenceHref } from '@graindoc/reference/catalog';
import type { Pin } from '@graindoc/reference/paths';
import { site } from '../catalog.ts';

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

export function validateDeclarationId({ href, id }: { href: string; id: string }) {
	if (typeof id !== 'string' || !id || id.length > 2048) throw Error('Invalid declaration ID');
	return { href: validateReferenceHref(href), id };
}
