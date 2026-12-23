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
	const [waiting, setWaiting] = useState<string>();
	useEffect(() => {
		// Hold the URL as well as the article until Router has loaded the destination.
		let destination: typeof router.history.location | undefined;
		return router.history.block({
			enableBeforeUnload: false,
			async blockerFn({ action, nextLocation: next, currentLocation: current }) {
				destination = next;
				const isLink = ['PUSH', 'REPLACE'].includes(action);
				const samePage = next.pathname === current.pathname && next.search === current.search;
				if (!isLink || samePage || !site.target(grainHref(next.href)).pkg) {
					setWaiting(undefined);
					return false;
				}

				setWaiting(next.href);
				await router.preloadRoute({ to: next.pathname, search: router.options.parseSearch(next.search) });
				// A later click wins even if this preload finishes first.
				if (destination !== next) return true;
				setWaiting(undefined);
				return false;
			},
		});
	}, [router]);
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
