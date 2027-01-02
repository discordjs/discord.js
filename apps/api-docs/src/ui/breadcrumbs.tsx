import type { EntryPoint, SymbolSummary } from '@graindoc/model';
import { ChevronRight, Box } from 'lucide-react';
import { DocsLink } from './docs-link';
import { KindIcon } from './kind-icon';
import { packageHref } from './lib/address';
import { kindInfo } from './lib/exports';
import type { PackageKey } from './lib/types';

interface BreadcrumbsProps {
	overview: string;
	id: PackageKey;
	summary?: SymbolSummary;
	path: string[];
	entryPoint?: EntryPoint;
	activePath: string[];
	linkKind: boolean;
	search: string;
}
export function Breadcrumbs({
	overview,
	id,
	summary,
	path,
	entryPoint,
	activePath,
	linkKind,
	search,
}: BreadcrumbsProps) {
	return (
		<nav className="breadcrumbs" aria-label="Declaration location">
			<span className="ancestor-package">
				<Box aria-hidden="true" />
				<DocsLink href={overview}>{id.name}</DocsLink>
				<ChevronRight />
			</span>
			{summary && path.length === 1 && <KindIcon kind={summary.kind} />}
			{path.slice(0, -1).map((piece, i) => (
				<span key={i}>
					<DocsLink
						href={packageHref(id, {
							entryPoint,
							path: activePath.slice(0, i + 1 + activePath.length - path.length),
						})}
					>
						{piece}
					</DocsLink>
					<ChevronRight />
				</span>
			))}
			{summary && path.length === 1 && linkKind ? (
				<DocsLink className="crumb-kind" href={packageHref(id, { entryPoint, kind: summary.kind }) + '#exports'}>
					{kindInfo(summary.kind).plural}
				</DocsLink>
			) : (
				<span>{summary ? kindInfo(summary.kind).plural : search ? 'Search' : 'Overview'}</span>
			)}
		</nav>
	);
}
