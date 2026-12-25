import { Link, useRouter } from '@tanstack/react-router';
import type { ComponentProps } from 'react';
import { site } from '../catalog';
import { grainHref, resourceUri } from '../uri';

interface DocsLinkProps extends ComponentProps<'a'> {
	preload?: 'intent' | 'viewport' | false;
}

export function DocsLink({ preload, ...props }: DocsLinkProps) {
	const { href, download } = props;
	if (!href?.startsWith('/') || href.startsWith('//') || download) return <a {...props} />;
	return <InternalLink preload={preload} {...props} href={href} />;
}

interface InternalLinkProps extends DocsLinkProps {
	href: string;
}

function InternalLink({ href, preload, ...props }: InternalLinkProps) {
	const router = useRouter();
	const connection =
		typeof navigator !== 'undefined' && 'connection' in navigator
			? (navigator.connection as { saveData?: boolean })
			: undefined;
	const uri = resourceUri(href);
	// Viewport preloading is for server snapshots. A visible link must never import an npm package.
	const canPreload = preload && !connection?.saveData && site.target(grainHref(uri)).pkg;
	const url = new URL(uri, 'https://docs.invalid');
	return (
		<Link
			{...props}
			preload={canPreload ? preload : false}
			preloadDelay={preload === 'viewport' ? 350 : 100}
			to={url.pathname}
			search={router.options.parseSearch(url.search)}
			hash={url.hash.slice(1)}
			activeOptions={{ exact: true, includeHash: true }}
		/>
	);
}
