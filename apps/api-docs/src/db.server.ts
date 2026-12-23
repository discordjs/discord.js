import { connectDatabase } from '@graindoc/reference/sqlite';
import { getRequest } from '@tanstack/react-start/server';
import { exports as worker } from 'cloudflare:workers';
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
