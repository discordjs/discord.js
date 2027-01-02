export type Phase = 'idle' | 'loading';
type Update = (phase: Phase) => void;

// A preload is only a hint. Let the router handle a failed destination
// through its ordinary error boundary, unless a newer link superseded it.
export function createNavigation() {
	type State = { status: 'idle' } | { status: 'loading'; preload: Promise<unknown> };
	let state: State = { status: 'idle' };
	function cancel(update: Update) {
		state = { status: 'idle' };
		update(state.status);
		return false;
	}
	async function wait(preload: Promise<unknown>, update: Update) {
		const current = { status: 'loading', preload } as const;
		state = current;
		update(current.status);
		await current.preload.catch(() => undefined);
		if (state !== current) return true;
		return cancel(update);
	}
	return { wait, cancel };
}
