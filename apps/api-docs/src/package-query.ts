import { Declaration, Export, Package, select, type PackageQuery } from '@graindoc/aql';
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
		release: Declaration.release,
		overload: Declaration.overload,
	}).from(visible);

	const [pkg, exports, rows] = await Promise.all([db.get(packageQuery), db.all(exportsQuery), db.all(summariesQuery)]);
	if (!pkg) throw new Error('Unknown package');

	const visibleIds = new Set(rows.map((row) => row.id));
	const declarations = rows.filter((row) => !row.parent || visibleIds.has(row.parent));
	return { pkg, exports, declarations };
}
