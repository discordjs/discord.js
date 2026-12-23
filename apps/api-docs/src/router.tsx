import { createRouter, Link } from '@tanstack/react-router';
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

function ReferenceError() {
	return (
		<main className="mx-auto my-[10vh] max-w-xl p-8">
			<h1 className="mb-4 text-2xl font-[650]">Couldn’t open this reference</h1>
			<button onClick={() => location.reload()}>Retry</button> · <Link to="/">API home</Link>
		</main>
	);
}

declare module '@tanstack/react-router' {
	interface Register {
		router: ReturnType<typeof getRouter>;
	}
}
