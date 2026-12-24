import type { FragmentExport } from '@graindoc/crawler';
import { ArrowUpRight, ChevronRight } from 'lucide-react';
import { RouteLink } from './export-navigation';
import type { RouteHref } from './lib/types';

interface DeclarationListProps {
	entries: FragmentExport[];
	href: RouteHref;
	showPath?: boolean;
}
export function DeclarationList({ entries, href, showPath }: DeclarationListProps) {
	return (
		<ul className="declaration-list">
			{entries.map((item, i) => {
				const destination = href(item);
				return (
					<li key={i}>
						<RouteLink {...{ item, href, showPath }} />
						{destination && (destination.startsWith('/') ? <ChevronRight /> : <ArrowUpRight />)}
					</li>
				);
			})}
		</ul>
	);
}
