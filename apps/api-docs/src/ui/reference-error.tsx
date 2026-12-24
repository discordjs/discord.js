import { Link } from '@tanstack/react-router';
import { useEffect } from 'react';

export function ReferenceError() {
	// An open tab can still call the previous deployment's server functions.
	// Only reload if this build is gone, and at most once per build.
	useEffect(() => {
		if (import.meta.env.DEV) return;
		const controller = new AbortController();
		async function checkDeployment() {
			const bundle = import.meta.url;
			const key = 'api-docs:last-reloaded-bundle';
			if (sessionStorage.getItem(key) === bundle) return;
			const response = await fetch(bundle, { method: 'HEAD', cache: 'no-store', signal: controller.signal });
			if (response.status !== 404 || controller.signal.aborted) return;
			sessionStorage.setItem(key, bundle);
			location.reload();
		}
		// Offline and storage-restricted browsers keep the manual retry button.
		void checkDeployment().catch(() => {});
		return () => controller.abort();
	}, []);

	return (
		<main className="mx-auto my-[10vh] max-w-xl p-8">
			<h1 className="mb-4 text-2xl font-[650]">Couldn’t open this reference</h1>
			<button onClick={() => location.reload()}>Retry</button> · <Link to="/">API home</Link>
		</main>
	);
}
