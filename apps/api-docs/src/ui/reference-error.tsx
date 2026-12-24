import { Link } from '@tanstack/react-router';

export function ReferenceError() {
	return (
		<main className="mx-auto my-[10vh] max-w-xl p-8">
			<h1 className="mb-4 text-2xl font-[650]">Couldn’t open this reference</h1>
			<button onClick={() => location.reload()}>Retry</button> · <Link to="/">API home</Link>
		</main>
	);
}
