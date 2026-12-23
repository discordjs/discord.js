import { DocsProvider } from '@graindoc/reference';
import { PendingTarget } from '@graindoc/reference/components/docs-link';
import { layoutSignature } from '@graindoc/reference/signature-layout';
import { useRouter } from '@tanstack/react-router';
import { useEffect, useState, type ReactNode } from 'react';
import { site } from '../catalog';
import { grainHref, resourceUri } from '../reference/uri';
import { InternalLink } from './internal-link';

interface NavigationProps {
	children: ReactNode;
}

export function Navigation({ children }: NavigationProps) {
	const router = useRouter();
	const waiting = usePendingNavigation();

	return (
		<PendingTarget.Provider value={waiting}>
			<DocsProvider
				layoutSignature={layoutSignature}
				Link={InternalLink}
				navigate={(href, options) =>
					router.navigate({
						href: resourceUri(href),
						replace: options?.replace,
						resetScroll: options?.scroll,
						viewTransition: options?.viewTransition,
					})
				}
			>
				{children}
			</DocsProvider>
			{waiting && (
				<div role="status" className="navigation-progress">
					<span className="visually-hidden">Loading reference</span>
				</div>
			)}
		</PendingTarget.Provider>
	);
}

// Keep the current URL and article visible while Router loads an internal docs link.
function usePendingNavigation() {
	const router = useRouter();
	const [waiting, setWaiting] = useState<string>();
	useEffect(() => {
		let latestNavigation = 0;
		return router.history.block({
			enableBeforeUnload: false,
			async blockerFn({ action, nextLocation: next, currentLocation: current }) {
				const navigation = ++latestNavigation;
				const isLink = ['PUSH', 'REPLACE'].includes(action);
				const samePage = next.pathname === current.pathname && next.search === current.search;
				if (!isLink || samePage || !site.target(grainHref(next.href)).pkg) {
					setWaiting(undefined);
					return false;
				}

				setWaiting(next.href);
				await router.preloadRoute({ to: next.pathname, search: router.options.parseSearch(next.search) });
				// A later click wins even if this preload finishes first.
				if (navigation !== latestNavigation) return true;
				setWaiting(undefined);
				return false;
			},
		});
	}, [router]);
	return waiting;
}
