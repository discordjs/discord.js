import { Declaration as D, Export, Package, on, select } from '@graindoc/aql';
import { validateReferenceHref } from '@graindoc/reference/catalog';
import type { ReferenceRows } from '@graindoc/reference/release';
import { createServerFn } from '@tanstack/react-start';
import { db } from '../../db.server';
import { publicDeclarationsQuery, releaseQuery } from './-queries';

export const packageQuery = createServerFn({ method: 'GET' })
	.validator(validateReferenceHref)
	.handler(async ({ data: href }) => {
		const release = releaseQuery(href);
		const visible = publicDeclarationsQuery(release);
		const summaries = select({
			id: D.id,
			symbolId: D.symbolId,
			name: D.name,
			path: D.path,
			kind: D.kind,
			parent: D.parent,
			visibility: D.visibility,
			release: D.release,
			overload: D.overload,
		}).from(visible);
		const owners = select({ id: D.id }).from(visible);
		const [pkg, exports, members] = await Promise.all([
			db.get(
				select({
					name: Package.name,
					version: Package.version,
					ecosystem: Package.ecosystem,
					metadata: Package.metadata,
				}).from(release),
			),
			db.all(
				select({
					symbolId: Export.symbolId,
					path: Export.path,
					entryPoint: Export.entryPoint,
					conditions: Export.conditions,
				}).from(select(Export).from(release)),
			),
			db.all(summaries.leftJoin(owners, on(D.parent, D.id))),
		]);
		if (!pkg) throw Error('Unknown package');
		// Keep top-level declarations and members of visible owners.
		const declarations = members.flatMap(({ left, right }) => (left.parent && !right ? [] : [left]));
		return { pkg, exports, declarations } satisfies ReferenceRows;
	});
