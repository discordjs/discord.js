import { Declaration, Package, inArray, select } from '@graindoc/aql';
import type { EntryPoint, PackageId, Symbol } from '@graindoc/model';
import type { NpmMetadata } from '@graindoc/npm';
import { createNpmWorker } from '@graindoc/npm/browser';
import NpmWorker from '@graindoc/npm/worker?worker';
import { toDeclaration } from '../client-notes';
import { readPackage } from '../package-query';
import { publicDeclarationsQuery } from '../queries';
import type { Details, Release } from '../ui/lib/types';
import { createRelease } from '../ui/release';

export const npm = createNpmWorker(() => new NpmWorker({ name: 'Graindoc npm' }));

export type PageData = { details: Details; release?: Release; message?: string };

async function load(id: PackageId, entryPoint?: EntryPoint): Promise<PageData> {
	const db = npm.database([{ name: id.name, version: id.version, entryPoint }]);
	const release = select(Package);
	const data = await readPackage(db, release);
	const metadata: NpmMetadata | undefined = data.pkg.metadata;
	if (metadata?.message) return { details: metadata.details, message: metadata.message };

	const visible = publicDeclarationsQuery(release);
	// Read a declaration and its direct members together so rendering a class
	// never needs a round trip to the worker for every method.
	const children = Map.groupBy(data.declarations, (row) => row.parent);
	const loaded = new Map<string, Symbol>();
	return createRelease(data, loaded, async (id) => {
		const members = children.get(id) ?? [];
		const ids = [id, ...members.map((member) => member.id)];
		const rows = await db.all(visible.where(inArray(Declaration.id, ids)));
		for (const row of rows) loaded.set(row.id, toDeclaration(row));
		return loaded.get(id);
	});
}

// Allow a host that already has the current release to serve hover cards
// and type expansion without starting a second compiler.
let active: PageData | undefined;
export function provideRelease(data: PageData) {
	active = data;
	return () => {
		if (active === data) active = undefined;
	};
}

// Share in-flight work across React retries, previews and route changes.
const cache = new Map<string, Promise<PageData>>();
export function npmPage(id: PackageId, point?: EntryPoint) {
	const current = active?.release;
	if (
		current &&
		current.id.name === id.name &&
		current.id.version === id.version &&
		(!point || current.view.entryPoints().some((p) => p.path === point.path))
	)
		return Promise.resolve(active!);
	const key = JSON.stringify([id.name, id.version, point?.path ?? '.', point?.conditions ?? []]);
	let page = cache.get(key);
	if (!page) {
		page = load(id, point).catch((error) => ({
			details: {},
			message: error instanceof Error ? error.message : 'Could not open package.',
		}));
		if (cache.size >= 4) cache.delete(cache.keys().next().value!);
	}
	cache.delete(key);
	cache.set(key, page);
	return page;
}
export async function openRelease(id: PackageId, point?: EntryPoint) {
	const { release, message } = await npmPage(id, point);
	if (!release) throw Error(message);
	return release;
}
