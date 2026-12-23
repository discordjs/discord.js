import { createRouter } from '@tanstack/react-router';
import { ReferenceError } from './components/reference-error';
import { parseSearch, stringifySearch } from './reference/uri';
import { routeTree } from './routeTree.gen';

export function getRouter() {
	return createRouter({
		defaultPendingMs: Infinity,
		defaultStaleTime: 5 * 60_000,
		routeTree,
		scrollRestoration: true,
		defaultPreload: false,
		defaultViewTransition: true,
		parseSearch,
		stringifySearch,
		defaultErrorComponent: ReferenceError,
	});
}

declare module '@tanstack/react-router' {
	interface Register {
		router: ReturnType<typeof getRouter>;
	}
}
