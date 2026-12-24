import { Link, useRouter } from '@tanstack/react-router';
import type { ComponentProps } from 'react';
import { resourceUri } from '../uri';

export function DocsLink(props: ComponentProps<'a'>) {
	const { href, download } = props;
	if (!href?.startsWith('/') || href.startsWith('//') || download) return <a {...props} />;
	return <InternalLink {...props} href={href} />;
}

interface InternalLinkProps extends ComponentProps<'a'> {
	href: string;
}

function InternalLink({ href, ...props }: InternalLinkProps) {
	const router = useRouter();
	const uri = resourceUri(href);
	const url = new URL(uri, 'https://docs.invalid');
	return (
		<Link
			{...props}
			to={url.pathname}
			search={router.options.parseSearch(url.search)}
			hash={url.hash.slice(1)}
			activeOptions={{ exact: true, includeHash: true }}
		/>
	);
}
