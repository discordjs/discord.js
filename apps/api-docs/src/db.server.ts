import { connectDatabase, PackageDatabase as SQLite, type ReferenceQuery } from '@graindoc/reference/sqlite';
import wasm from '@graindoc/reference/worker.wasm';
import { getRequest } from '@tanstack/react-start/server';
import { DurableObject, exports as worker } from 'cloudflare:workers';
import { site } from './catalog';

// Each HTTP request shares one RPC session per package, including streamed reads.
// Cloudflare disposes the session when the response completes.
const sessions = new WeakMap<Request, Map<string, ReturnType<typeof openSession>>>();

function openSession(name: string) {
	return worker.PackageDatabase.getByName(name).open();
}

export const db = connectDatabase(site, (name) => {
	const request = getRequest();
	let packages = sessions.get(request);
	if (!packages) {
		packages = new Map();
		sessions.set(request, packages);
	}
	const existing = packages.get(name);
	if (existing) return existing;
	const session = openSession(name);
	packages.set(name, session);
	return session;
});

export class PackageDatabase extends DurableObject<Env> {
	private database = new SQLite(this.ctx.storage, {
		compiler: __EXTRACTOR__,
		wasm,
		assets: import.meta.env.DEV ? undefined : this.env.ASSETS,
	});

	open() {
		return { query: (request: ReferenceQuery) => this.query(request) };
	}

	private query(request: ReferenceQuery) {
		if ('plan' in request) return this.database.query(request);
		// Concurrent loaders must only import a new release once.
		return this.ctx.blockConcurrencyWhile(() => this.database.query(request));
	}
}
