import type { ReactNode } from 'react';
import { DocsLink } from '../docs-link';
import type { PackageItem } from '../lib/types';

interface ReleaseEntryProps {
	release: PackageItem;
	href: string;
	action?: ReactNode;
}

export function ReleaseEntry({ release, href, action }: ReleaseEntryProps) {
	return (
		<li className="flex items-center border-b border-border">
			<DocsLink className="min-w-0 flex-1 py-3 wrap-anywhere text-ink no-underline hover:text-brand" href={href}>
				{release.name} <code className="ml-1.5 text-muted-foreground">{release.version}</code>
			</DocsLink>
			{action}
		</li>
	);
}
