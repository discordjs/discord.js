import { PackageDatabase as SQLite, type ReferenceQuery } from '@graindoc/reference/sqlite';
import wasm from '@graindoc/reference/worker.wasm';
import { DurableObject } from 'cloudflare:workers';

export { default } from '@tanstack/react-start/server-entry';

// Cloudflare routes each package to its own SQLite database.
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
