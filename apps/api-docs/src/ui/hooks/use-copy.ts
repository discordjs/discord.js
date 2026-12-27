import { useEffect, useState } from 'react';

type CopyState = { status: 'idle' | 'copying' | 'copied' | 'failed' };

export function useCopy(duration = 2000) {
	const [state, setState] = useState<CopyState>({ status: 'idle' });
	useEffect(() => {
		if (state.status !== 'copied' && state.status !== 'failed') return;
		const timer = setTimeout(() => setState({ status: 'idle' }), duration);
		return () => clearTimeout(timer);
	}, [state, duration]);

	async function copyAction(text: string) {
		const attempt = { status: 'copying' } as const;
		setState(attempt);
		try {
			await navigator.clipboard.writeText(text);
			setState((current) => (current === attempt ? { status: 'copied' } : current));
		} catch {
			setState((current) => (current === attempt ? { status: 'failed' } : current));
		}
	}
	return { copied: state.status === 'copied', failed: state.status === 'failed', copyAction };
}
