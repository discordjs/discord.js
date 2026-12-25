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
		release: Export.release,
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

	// An exported binding can be public through a private module. Otherwise
	// keep a child only if its entire owner chain is present.
	const exported = new Set(exports.filter((row) => row.release === 'public').map((row) => row.symbolId));
	const children = Map.groupBy(rows, (row) => row.parent);
	const pending = rows.filter((row) => !row.parent || exported.has(row.symbolId));
	const reachable = new Set<string>();
	while (pending.length) {
		const { id } = pending.pop()!;
		if (reachable.has(id)) continue;
		reachable.add(id);
		for (const child of children.get(id) ?? []) pending.push(child);
	}
	const declarations = rows.filter((row) => reachable.has(row.id));
	return { pkg, exports, declarations };
}
