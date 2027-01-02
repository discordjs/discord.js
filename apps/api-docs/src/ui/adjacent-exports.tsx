import { ArrowLeft, ArrowRight } from 'lucide-react';
import { DocsLink } from './docs-link';
import { Identifier } from './docs/index';
import { kindInfo } from './lib/exports';
import type { NavigationRow } from './lib/types';

interface AdjacentExportsProps {
	items: NavigationRow[];
}
export function AdjacentExports({ items }: AdjacentExportsProps) {
	const current = items.find((row) => row.active === 'page');
	if (!current) return null;
	const group = items.filter((row) => row.kind === current.kind);
	if (group.length < 2) return null;
	const index = group.indexOf(current);
	const previous = group[index - 1];
	const next = group[index + 1];
	return (
		<nav className="adjacent-exports" aria-label={kindInfo(current.kind).plural}>
			{previous && (
				<DocsLink preload="viewport" rel="prev" href={previous.href}>
					<span>
						<ArrowLeft /> Previous
					</span>
					<Identifier text={previous.label} />
				</DocsLink>
			)}
			{next && (
				<DocsLink preload="viewport" rel="next" href={next.href}>
					<span>
						Next <ArrowRight />
					</span>
					<Identifier text={next.label} />
				</DocsLink>
			)}
		</nav>
	);
}
