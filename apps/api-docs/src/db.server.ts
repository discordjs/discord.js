import { openDatabase } from '@graindoc/server/worker';
import { getRequestHeader, setResponseHeader } from '@tanstack/react-start/server';
import { site } from './catalog';
import { releaseHeaders } from './routes/npm/-http';

export const db = openDatabase(site);

// SSR sets its own document headers. Only cache successful public data reads here.
export function cacheRelease(latest: boolean) {
	if (getRequestHeader('x-tsr-serverfn') === 'true') {
		for (const [name, value] of Object.entries(releaseHeaders(latest))) setResponseHeader(name, value);
	}
}
