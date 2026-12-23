import { DocsLink } from '@graindoc/reference';
import { Bookmark, History } from 'lucide-react';

interface LibraryLinksProps {
	pathname: string;
}

export const libraryLinks = [
	{ href: '/bookmarks', label: 'Bookmarks', Icon: Bookmark },
	{ href: '/history', label: 'History', Icon: History },
];

export function LibraryLinks({ pathname }: LibraryLinksProps) {
	return (
		<nav className="flex items-center gap-1 narrow:hidden" aria-label="Library">
			{libraryLinks.map(({ href, label, Icon }) => (
				<DocsLink
					key={href}
					href={href}
					title={label}
					aria-label={label}
					aria-current={pathname === href ? 'page' : undefined}
					className="grid size-8.5 place-items-center rounded-lg text-muted-foreground hover:bg-tint hover:text-brand aria-[current=page]:bg-tint aria-[current=page]:text-brand"
				>
					<Icon size={17} />
				</DocsLink>
			))}
		</nav>
	);
}
