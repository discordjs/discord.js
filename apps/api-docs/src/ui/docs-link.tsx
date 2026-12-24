import { Link, useRouter } from '@tanstack/react-router';
import type { ComponentProps } from 'react';
import { resourceUri } from '../uri';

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
	const url = new URL(uri, 'https://docs.invalid');
	return (
		<Link
			{...props}
			preload={connection?.saveData ? false : preload}
			preloadDelay={preload === 'viewport' ? 350 : 100}
			to={url.pathname}
			search={router.options.parseSearch(url.search)}
			hash={url.hash.slice(1)}
			activeOptions={{ exact: true, includeHash: true }}
		/>
	);
}
