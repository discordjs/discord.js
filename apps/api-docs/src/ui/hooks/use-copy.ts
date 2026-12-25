import { startTransition, useEffect, useState } from 'react';

// Start clipboard access in the click handler while the user gesture is active.
export function useCopy(duration = 2000) {
	const [result, setResult] = useState<{ copied: boolean } | null>(null);
	useEffect(() => {
		if (!result) return;
		const timer = setTimeout(() => setResult(null), duration);
		return () => clearTimeout(timer);
	}, [result, duration]);

	async function copyAction(text: string) {
		try {
			await navigator.clipboard.writeText(text);
			startTransition(() => setResult({ copied: true }));
		} catch {
			startTransition(() => setResult({ copied: false }));
		}
	}
	return { copied: result?.copied, failed: result?.copied === false, copyAction };
}
