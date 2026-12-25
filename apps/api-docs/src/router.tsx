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
		defaultViewTransition: {
			types: ({ fromLocation, toLocation, pathChanged }) => {
				if (!fromLocation || !pathChanged || matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
				return toLocation.state.__TSR_index < fromLocation.state.__TSR_index ? ['back'] : ['forward'];
			},
		},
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
