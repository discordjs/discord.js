import { Declaration, Export, Package, on, select } from '@graindoc/aql';
import { createServerFn } from '@tanstack/react-start';
import { cacheRelease, db } from './db.server';
import { publicDeclarationsQuery, releaseQuery, validateRelease } from './queries';

export const getPackage = createServerFn({ method: 'GET' })
	.validator(validateRelease)
	.handler(async ({ data: target }) => {
		const release = releaseQuery(target);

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
		cacheRelease(target.latest);
		return { pkg, exports, declarations };
	});

export type PackageData = Awaited<ReturnType<typeof getPackage>>;
