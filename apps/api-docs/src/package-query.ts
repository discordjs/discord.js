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

	const [pkg, routes, rows] = await Promise.all([db.get(packageQuery), db.all(exportsQuery), db.all(summariesQuery)]);
	if (!pkg) throw new Error('Unknown package');

	const visibleIds = new Set(rows.map((row) => row.id));
	const declarations = rows
		.filter((row) => !row.parent || visibleIds.has(row.parent))
		.map(({ id, symbolId, ...row }) => ({ id, ...row, symbolId: symbolId === id ? undefined : symbolId }));

	// Keep declaration and export order independent. An alias may name the same
	// binding more than once, and one binding can contain several overloads.
	const bindings = Map.groupBy(declarations.keys(), (index) => {
		const row = declarations[index];
		return row.symbolId ?? row.id;
	});
	const exports: { entryPoint: string; conditions: string[]; targets: { index: number; alias?: string[] }[] }[] = [];
	for (const { entryPoint, conditions, symbolId, path } of routes) {
		// Group only consecutive entries so the preferred alias stays first.
		let group = exports.at(-1);
		if (!group || group.entryPoint !== entryPoint || !samePath(group.conditions, conditions)) {
			group = { entryPoint, conditions, targets: [] };
			exports.push(group);
		}
		for (const index of bindings.get(symbolId) ?? []) {
			const alias = samePath(declarations[index].path, path) ? undefined : path;
			group.targets.push({ index, alias });
		}
	}
	return { pkg, exports, declarations };
}

function samePath(left: string[], right: string[]) {
	return left.length === right.length && left.every((part, position) => part === right[position]);
}
