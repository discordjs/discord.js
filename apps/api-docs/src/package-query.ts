import type { Reader } from '@graindoc/client/database';
import type { PackageId } from '@graindoc/model';
import { minimumRelease, spec } from './queries.ts';

// Read the whole release for offline navigation, including alternate entries.
export async function readPackage(db: Reader, id: PackageId) {
	const api = db.package(spec(id), { allEntries: true });
	const info = await db.get(api.select({ id: true, metadata: true, entries: true }));
	if (!info) return;
	const pkg = { ...info.id, metadata: info.metadata };
	const [exports, declarations] = await Promise.all([
		db.all(
			api.exports.where({ minimumRelease }).select({
				symbolId: true,
				path: true,
				entryPoint: true,
				conditions: true,
				release: true,
			}),
		),
		db.all(
			api.declarations.where({ minimumRelease }).select({
				id: true,
				symbolId: true,
				name: true,
				path: true,
				kind: true,
				parent: true,
				release: true,
				overload: true,
			}),
		),
	]);

	return { pkg, exports, declarations, entries: info.entries };
}
