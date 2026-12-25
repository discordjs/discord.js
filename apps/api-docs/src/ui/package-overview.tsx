import type { FragmentExport, FragmentPackage } from '@graindoc/crawler';
import type { EntryPoint } from '@graindoc/model';
import { PackageOpen } from 'lucide-react';
import { DeclarationList } from './declaration-list';
import { DocsLink } from './docs-link';
import { DocSection } from './docs/index';
import { ExportPagination, exportNavigation } from './export-navigation';
import { Install } from './install';
import { packageHref } from './lib/address';
import { exportSource, kindInfo } from './lib/exports';
import type { Selection, Details, PackageKey, RouteHref } from './lib/types';

interface PackageOverviewProps {
	id: PackageKey;
	details: Details;
	selected: Selection;
	entryPoint?: EntryPoint;
	path: string[];
	overview: string;
	onOverview: boolean;
	view: FragmentPackage;
	roots: FragmentExport[];
	matches: FragmentExport[];
	href: RouteHref;
	hideReexports: boolean;
}
export function PackageOverview({
	id,
	details,
	selected,
	entryPoint,
	path,
	overview,
	onOverview,
	view,
	roots,
	matches,
	href,
	hideReexports,
}: PackageOverviewProps) {
	const { search } = selected;
	const result = exportNavigation(view, entryPoint, search, selected.page, selected.kind, roots, !hideReexports);
	const entries = onOverview ? result.entries : matches.filter((item) => !hideReexports || !exportSource(item));
	const count = onOverview ? result.count : entries.length;
	return (
		<section>
			<div className="overview-heading">
				<h2>{path.length ? path.at(-1) : search ? 'Matching exports' : id.name}</h2>
			</div>
			{onOverview && !search && (
				<>
					{details.description && <p className="summary">{details.description}</p>}
					<DocSection id="installation" title="Installation">
						<Install id={id} />
					</DocSection>
				</>
			)}
			<DocSection id="exports" title={search ? 'Results for “' + search + '”' : 'Exports'} count={count}>
				{onOverview && result.kinds.length > 1 && (
					<nav className="kind-filter" aria-label="Filter exports by kind">
						{[undefined, ...result.kinds].map((kind) => (
							<DocsLink
								key={kind ?? 'all'}
								href={packageHref(id, { entryPoint, search, kind }) + '#exports'}
								aria-current={selected.kind === kind ? 'true' : undefined}
							>
								{kind ? kindInfo(kind).plural : 'All'}
							</DocsLink>
						))}
					</nav>
				)}
				{count > 0 ? (
					<DeclarationList entries={entries} href={href} showPath={Boolean(search)} />
				) : (
					<div className="no-exports">
						<PackageOpen />
						<p>
							{hideReexports
								? 'Turn on Re-exports in the header to include declarations from dependencies.'
								: search
									? 'No matching exports. Try a shorter symbol name.'
									: 'No public declarations found here.'}
						</p>
						<DocsLink href={overview}>Return to overview</DocsLink>
					</div>
				)}
				{onOverview && <ExportPagination {...{ id, selected, entryPoint, result }} />}
			</DocSection>
		</section>
	);
}
