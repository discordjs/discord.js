import { createRouter } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen';
import { ReferenceError } from './ui/reference-error';
import { parseSearch, stringifySearch } from './uri';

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
