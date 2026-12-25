import { wrap, type Remote } from 'comlink';
import type { NpmApi } from './database.worker';
import DatabaseWorker from './database.worker?worker';

let current: ReturnType<typeof start> | undefined;

// Comlink handles messages. A failed worker must also settle pending Suspense reads.
function start() {
	const worker = new DatabaseWorker({ name: 'Graindoc npm' });
	const api = wrap<NpmApi>(worker);
	const aborted = new AbortController();
	let readers = 0;
	let idle: ReturnType<typeof setTimeout>;

	function stop() {
		clearTimeout(idle);
		worker.terminate();
		aborted.abort();
		if (current === send) current = undefined;
	}
	worker.onerror = stop;
	worker.onmessageerror = stop;

	return send;

	async function send<Result>(run: (worker: Remote<NpmApi>) => Promise<Result>) {
		clearTimeout(idle);
		readers++;
		const stopped = Promise.withResolvers<never>();
		const timeout = setTimeout(() => stopped.reject(new Error('The package request timed out.')), 60_000);
		const reject = () => stopped.reject(new Error('The browser worker stopped. Retry the package.'));
		aborted.signal.addEventListener('abort', reject);
		try {
			return await Promise.race([run(api), stopped.promise]);
		} finally {
			clearTimeout(timeout);
			aborted.signal.removeEventListener('abort', reject);
			readers--;
			if (!readers && !aborted.signal.aborted) idle = setTimeout(stop, 180_000);
		}
	}
}

export function request<Result>(run: (worker: Remote<NpmApi>) => Promise<Result>, mode?: 'fresh') {
	// A trapped compiler cannot recover. Let pending reads finish on the old worker.
	if (!current || mode === 'fresh') current = start();
	return current(run);
}
