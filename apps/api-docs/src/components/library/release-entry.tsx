import { DocsLink } from '@graindoc/reference';
import { SavePackage } from '@graindoc/reference/components/library';
import { packageHref } from '@graindoc/reference/lib/address';
import type { PackageItem } from '@graindoc/reference/lib/types';
import { isDiscordPackage } from '../../catalog';

interface ReleaseEntryProps {
	release: PackageItem;
}

export function ReleaseEntry({ release }: ReleaseEntryProps) {
	return (
		<li className="flex items-center border-b border-border">
			<DocsLink
				className="min-w-0 flex-1 py-3 wrap-anywhere text-ink no-underline hover:text-brand"
				href={packageHref(release)}
			>
				{release.name} <code className="ml-1.5 text-muted-foreground">{release.version}</code>
			</DocsLink>
			{isDiscordPackage(release.name) && <SavePackage item={release} />}
		</li>
	);
}
