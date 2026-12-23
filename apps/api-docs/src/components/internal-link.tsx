import { Target } from '@graindoc/reference/components/docs-link';
import { Link, useRouter } from '@tanstack/react-router';
import type { ComponentProps } from 'react';
import { resourceUri } from '../reference/uri';

interface InternalLinkProps extends ComponentProps<'a'> {
	href: string;
}

export function InternalLink({ href, ...props }: InternalLinkProps) {
	const router = useRouter();
	const uri = resourceUri(href);
	const url = new URL(uri, 'https://docs.invalid');
	return (
		<Target.Provider value={uri}>
			<Link
				{...props}
				to={url.pathname}
				search={router.options.parseSearch(url.search)}
				hash={url.hash.slice(1)}
				activeOptions={{ exact: true, includeHash: true }}
			/>
		</Target.Provider>
	);
}
