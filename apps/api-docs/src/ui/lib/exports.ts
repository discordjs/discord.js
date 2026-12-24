import type { FragmentExport, FragmentPackage } from '@graindoc/crawler';
import type { SymbolSummary, EntryPoint } from '@graindoc/model';
import type { NavigationRow, RouteHref } from './types';
export { kindInfo, sortGroups } from '../docs/lib/kinds';
// TypeScript's export assignment is a routing segment, not an identifier.
export function publicPath(path: string[], name?: string) {
	if (path[0] !== 'export=') return path;
	if (path.length > 1) return path.slice(1);
	return [name && name !== 'export=' && !name.includes('/') ? name : 'Module export'];
}
export function rootExports(view: FragmentPackage, entryPoint?: EntryPoint) {
	const entries = view.children([], { entryPoint });
	const nested = entries.some((item) => item.export.path[0] === 'export=' && item.symbol?.kind === 'namespace')
		? view.children(['export='], { entryPoint })
		: [];
	if (!nested.length) return entries;
	return [
		...entries.filter((item) => item.export.path[0] !== 'export=' || item.symbol?.kind !== 'namespace'),
		...nested,
	];
}

// Only explicit package targets indicate dependency re-exports. Local barrel
// exports, aliases and references in a signature do not change ownership.
export function exportSource(item: FragmentExport) {
	return item.symbol ? undefined : item.export.target?.package;
}

export function exportKind(item: FragmentExport) {
	return exportSource(item) ? 're-export' : item.symbol?.kind;
}

export function visibleExport(item: FragmentExport, kind?: string) {
	return kind ? exportKind(item) === kind : !exportSource(item);
}

// An overload picker on the declaration page keeps the sidebar compact.
// Never merge different kinds or unrelated declarations sharing an export name.
export function navigationItems(
	entries: FragmentExport[],
	href: RouteHref,
	summary?: SymbolSummary,
	path: string[] = [],
) {
	const items = new Map<string, NavigationRow>();
	for (const item of entries) {
		const { symbol } = item;
		const kind = exportKind(item);
		const key = JSON.stringify([item.export.path, kind, symbol?.overload ? null : (symbol?.id ?? item.export.target)]);
		const active = summary && summary.id === symbol?.id ? 'page' : undefined;
		const existing = items.get(key);
		if (existing) {
			existing.active ||= active;
			if (active) existing.href = href(item) ?? existing.href;
			continue;
		}
		const destination = href(item);
		if (destination)
			items.set(key, {
				label: publicPath(item.export.path, symbol?.name).join('.'),
				kind,
				href: destination,
				active,
			});
	}
	const rows = Array.from(items.values());
	if (path.length > 1 && !rows.some((row) => row.active)) {
		const parent = rows.find(
			(row) => row.label === path[0] && ['class', 'namespace', 'interface', 'enum', 'module'].includes(row.kind ?? ''),
		);
		if (parent) parent.active = 'location';
	}
	return rows;
}
