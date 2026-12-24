import { DocsProvider } from '@graindoc/reference';
import { PendingTarget } from '@graindoc/reference/components/docs-link';
import { layoutSignature } from '@graindoc/reference/signature-layout';
import { useBlocker, useRouter } from '@tanstack/react-router';
import { useRef, useState, type ReactNode } from 'react';
import { site } from '../catalog';
import { grainHref, resourceUri } from '../reference/uri';
import { InternalLink } from './internal-link';

interface NavigationProps {
	children: ReactNode;
}

export function Navigation({ children }: NavigationProps) {
	const router = useRouter();
	const [waiting, setWaiting] = useState<string>();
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
				setWaiting(undefined);
				return false;
			}

			setWaiting(href);
			await router.preloadRoute({ to: next.pathname, search: next.search });
			// Only the most recent click can change the page.
			if (navigation !== latest.current) return true;
			setWaiting(undefined);
			return false;
		},
	});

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
