import { useBlocker, useRouter } from '@tanstack/react-router';
import { useState, type ReactNode } from 'react';
import { site } from '../catalog';
import { grainHref } from '../uri';
import { createNavigation, type Phase } from './navigation-state';

interface NavigationProps {
	children: ReactNode;
}

export function Navigation({ children }: NavigationProps) {
	const router = useRouter();
	const [navigation] = useState(createNavigation);
	const [phase, setPhase] = useState<Phase>('idle');

	// Keep the current URL and article visible until the destination is ready.
	useBlocker({
		enableBeforeUnload: false,
		shouldBlockFn({ current, next, action }) {
			const href = next.pathname + router.options.stringifySearch(next.search);
			const currentHref = current.pathname + router.options.stringifySearch(current.search);
			const isLink = action === 'PUSH' || action === 'REPLACE';
			if (!isLink || href === currentHref || !site.target(grainHref(href)).pkg) {
				return navigation.cancel(setPhase);
			}

			return navigation.wait(router.preloadRoute({ to: next.pathname, search: next.search }), setPhase);
		},
	});

	return (
		<>
			{children}
			{phase === 'loading' && (
				<div role="status" className="navigation-progress">
					<span className="visually-hidden">Loading reference</span>
				</div>
			)}
		</>
	);
}
