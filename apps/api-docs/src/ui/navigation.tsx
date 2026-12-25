import { useBlocker, useRouter } from '@tanstack/react-router';
import { Suspense, use, useRef, useState, type ReactNode } from 'react';
import { site } from '../catalog';
import { grainHref } from '../uri';

interface NavigationProps {
	children: ReactNode;
}

export function Navigation({ children }: NavigationProps) {
	const router = useRouter();
	const [destination, setDestination] = useState<Promise<unknown>>();
	const latest = useRef(0);

	// Keep the current URL and article visible until the destination is ready.
	useBlocker({
		enableBeforeUnload: false,
		async shouldBlockFn({ current, next, action }) {
			const navigation = ++latest.current;
			const href = next.pathname + router.options.stringifySearch(next.search);
			const currentHref = current.pathname + router.options.stringifySearch(current.search);
			const isLink = action === 'PUSH' || action === 'REPLACE';
			if (!isLink || href === currentHref || !site.target(grainHref(href)).pkg) {
				setDestination(undefined);
				return false;
			}

			const preload = router.preloadRoute({ to: next.pathname, search: next.search });
			setDestination(preload);
			await preload;
			// Only the most recent click can change the page.
			if (navigation !== latest.current) return true;
			setDestination(undefined);
			return false;
		},
	});

	return (
		<>
			{children}
			<Suspense
				fallback={
					<div role="status" className="navigation-progress">
						<span className="visually-hidden">Loading reference</span>
					</div>
				}
			>
				{destination && <Destination preload={destination} />}
			</Suspense>
		</>
	);
}

// Suspend only the progress indicator. The current article stays interactive.
function Destination({ preload }: { preload: Promise<unknown> }) {
	use(preload);
	return null;
}
