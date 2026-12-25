import { Declaration, Export, Package, on, select, type PackageQuery } from '@graindoc/aql';
import type { Database } from '@graindoc/crawler/aql';
import { publicDeclarationsQuery } from './queries.ts';

// Server snapshots and browser npm releases share the same navigation projection.
export async function readPackage(db: Database, release: PackageQuery) {
	const packageQuery = select({
		name: Package.name,
		version: Package.version,
		ecosystem: Package.ecosystem,
		metadata: Package.metadata,
	}).from(release);

	const exportsQuery = select({
		symbolId: Export.symbolId,
		path: Export.path,
		entryPoint: Export.entryPoint,
		conditions: Export.conditions,
	}).from(select(Export).from(release));

	const visible = publicDeclarationsQuery(release);
	const summariesQuery = select({
		id: Declaration.id,
		symbolId: Declaration.symbolId,
		name: Declaration.name,
		path: Declaration.path,
		kind: Declaration.kind,
		parent: Declaration.parent,
		visibility: Declaration.visibility,
		release: Declaration.release,
		overload: Declaration.overload,
	}).from(visible);
	const ownersQuery = select({ id: Declaration.id }).from(visible);

	const declarationsQuery = summariesQuery.leftJoin(ownersQuery, on(Declaration.parent, Declaration.id));

	const [pkg, exports, declarationsWithOwners] = await Promise.all([
		db.get(packageQuery),
		db.all(exportsQuery),
		db.all(declarationsQuery),
	]);
	if (!pkg) throw Error('Unknown package');

	// Keep top-level declarations and members of visible owners.
	const declarations = declarationsWithOwners
		.filter(({ left: declaration, right: owner }) => !declaration.parent || owner)
		.map(({ left: declaration }) => declaration);
	return { pkg, exports, declarations };
}
