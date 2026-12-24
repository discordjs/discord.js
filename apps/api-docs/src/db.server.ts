import { openDatabase } from '@graindoc/server/worker';
import { getRequestHeader, setResponseHeader } from '@tanstack/react-start/server';
import { site } from './catalog';
import { releaseCacheControl } from './routes/npm/-http';

export const db = openDatabase(site);

// SSR sets its own document headers. Only cache successful public data reads here.
export function cacheRelease(latest: boolean) {
	if (getRequestHeader('x-tsr-serverfn') === 'true') {
		setResponseHeader('Cache-Control', releaseCacheControl(latest));
	}
}
