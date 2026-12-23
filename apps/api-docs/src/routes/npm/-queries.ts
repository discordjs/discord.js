import { Declaration, Package, Visibility, eq, ne, select, type PackageQuery } from '@graindoc/aql';
import { site } from '../../catalog.ts';

export function releaseQuery(href: string) {
	const { pkg, latest } = site.requireRelease(href);
	const uri = `/npm/${pkg.name}/${latest ? 'latest' : pkg.version}`;
	return select(Package).where(eq(Package.alias, uri));
}

export function publicDeclarationsQuery(release: PackageQuery) {
	return select(Declaration)
		.from(release)
		.where(eq(Declaration.visibility, Visibility.Public), ne(Declaration.hidden, true));
}
