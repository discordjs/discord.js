import { useRouter } from '@tanstack/react-router';
import { Repeat2 } from 'lucide-react';
import { useSyncExternalStore } from 'react';

const changes = new EventTarget();
function subscribe(update: () => void) {
	changes.addEventListener('change', update);
	return () => changes.removeEventListener('change', update);
}

export function useReexports() {
	return useSyncExternalStore(
		subscribe,
		() => document.cookie.split(';').some((pair) => pair.trim() === 'grain.reexports=1'),
		() => false,
	);
}

export function ReexportsToggle() {
	const router = useRouter();
	const enabled = useReexports();

	function toggle() {
		// oxlint-disable-next-line unicorn/no-document-cookie -- Match the synchronous snapshot on HTTP previews too.
		document.cookie = 'grain.reexports=' + (enabled ? '0' : '1') + '; Path=/; SameSite=Lax; Max-Age=31536000';
		changes.dispatchEvent(new Event('change'));
		const url = new URL(location.href);
		if (url.searchParams.get('kind') === 're-export') url.searchParams.delete('kind');
		url.searchParams.delete('page');
		void router.navigate({ href: url.pathname + url.search + url.hash, replace: true });
	}

	return (
		<button
			type="button"
			className="reexports-toggle"
			role="switch"
			aria-label="Re-exports"
			aria-checked={enabled}
			title="Include re-exports from dependencies"
			onClick={toggle}
		>
			<Repeat2 aria-hidden="true" />
			<span>Re-exports</span>
			<i aria-hidden="true" />
		</button>
	);
}
