import type { EntryPoint } from '@graindoc/model';
import { ChevronRight, FileText, Search, X } from 'lucide-react';
import { ViewTransition, useDeferredValue, useState, useLayoutEffect, useRef } from 'react';
import { DocsLink } from './docs-link';
import { Identifier } from './docs/identifier';
import { KindIcon } from './kind-icon';
import { kindInfo, sortGroups } from './lib/exports';
import type { NavigationRow } from './lib/types';
import { ScrollList } from './scroll-list';

function Group({
	label,
	items,
	expanded,
	mobile,
}: {
	label: string;
	items: NavigationRow[];
	expanded: boolean;
	mobile?: boolean;
}) {
	const activeIndex = items.findIndex((item) => item.active);
	// About 24 characters fit on one line in the narrow desktop rail.
	// Use one height for the whole virtual group so its spacers stay accurate.
	const multiline = items.some((row) => row.label.length > 24);
	const group = useRef<HTMLDetailsElement>(null);
	const [initiallyOpen] = useState(expanded);
	// Reveal a newly selected row without closing groups the reader opened.
	useLayoutEffect(() => {
		if (activeIndex >= 0 && group.current) group.current.open = true;
	}, [activeIndex]);
	return (
		<details className="nav-group" data-multiline={multiline} ref={group} open={initiallyOpen}>
			<summary>
				<KindIcon kind={items[0]?.kind} />
				{label}
				<span className="group-count">{items.length}</span>
				<ChevronRight />
			</summary>
			<ScrollList label={label} items={items} activeIndex={activeIndex}>
				{({ label, href, active }) => (
					<DocsLink
						preload={active ? false : 'viewport'}
						href={href}
						className="nav-item"
						aria-current={active}
						title={label}
					>
						{active && !mobile && (
							<ViewTransition name="grain-selection" default="none" share="grain-shared">
								<i aria-hidden="true" className="active-marker" />
							</ViewTransition>
						)}
						<span>
							<Identifier text={label} />
						</span>
					</DocsLink>
				)}
			</ScrollList>
		</details>
	);
}

export function SymbolRail({
	items,
	overview,
	searchAction,
	entryPoint,
	search,
	onOverview,
	mobile,
}: {
	items: NavigationRow[];
	overview: string;
	searchAction: (data: FormData) => Promise<void>;
	entryPoint?: EntryPoint;
	search: string;
	onOverview: boolean;
	mobile?: boolean;
}) {
	const [filter, setFilter] = useState('');
	const term = useDeferredValue(filter.trim().toLowerCase());

	const grouped = new Map<string, NavigationRow[]>();
	for (const row of items) {
		if (!row.label.toLowerCase().includes(term)) continue;
		const key = kindInfo(row.kind).plural;
		const group = grouped.get(key);
		if (group) group.push(row);
		else grouped.set(key, [row]);
	}
	const groups = [...grouped.keys()].sort(sortGroups).map((label) => [label, grouped.get(label)!] as const);

	return (
		<nav className="symbol-rail" aria-label={mobile ? 'Browse package exports' : 'Package exports'}>
			<form action={searchAction} role="search" className="symbol-input" aria-label="Search all declarations">
				{entryPoint && <input type="hidden" name="entry" value={entryPoint.path} />}
				{entryPoint?.conditions?.map((c) => (
					<input key={c} type="hidden" name="condition" value={c} />
				))}
				<Search aria-hidden="true" />
				<input
					name="q"
					autoComplete="off"
					aria-label="Find a symbol"
					placeholder="Find a symbol…"
					maxLength={96}
					value={filter}
					onChange={(e) => setFilter(e.target.value)}
				/>
				{filter ? (
					<button type="button" aria-label="Clear symbol search" onClick={() => setFilter('')}>
						<X />
					</button>
				) : (
					<kbd>/</kbd>
				)}
				{filter.trim() && (
					<button type="submit" className="search-all">
						Search all members for “{filter.trim()}”
					</button>
				)}
			</form>
			<div className="symbol-scroll" aria-busy={term !== filter.trim().toLowerCase()}>
				<DocsLink
					className="nav-item overview-link"
					href={overview}
					aria-current={onOverview && !search ? 'page' : undefined}
				>
					<FileText />
					Overview
				</DocsLink>
				<div className="nav-label">API reference</div>
				{groups.map(([label, entries], i) => {
					return (
						<Group
							key={label + '-' + term}
							mobile={mobile}
							items={entries}
							label={label}
							expanded={
								Boolean(term) || entries.some((row) => row.active) || (i === 0 && !items.some((row) => row.active))
							}
						/>
					);
				})}
				{!groups.length && <p className="rail-empty">No matching exports.</p>}
			</div>
		</nav>
	);
}
