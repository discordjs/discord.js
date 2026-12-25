import type { FragmentPackage } from '@graindoc/crawler';
import type { EntryPoint } from '@graindoc/model';
import { chooseDeclaration } from '../../selection';
import { docsRegistry, fromSegments, exactVersion, selection } from './address';
import type { Selection, Query } from './types';

export function lookupPath(view: FragmentPackage, path: string[], entryPoint?: EntryPoint) {
	if (!path.length) return [];
	const entries = view.lookup(path, { entryPoint });
	return entries.length || path[0] === 'export=' ? entries : view.lookup(['export=', ...path], { entryPoint });
}

// Use the same routing rules for the full reference and inline previews.
export function resolveDeclaration(view: FragmentPackage, selected: Selection) {
	const available = view.entryPoints();
	const registry = view.meta?.extensions?.registry as { entry_points?: EntryPoint[] } | undefined;
	const advertised = registry?.entry_points;
	const entryPoints = advertised?.length
		? [...advertised, ...available.filter((point) => !advertised.some((other) => other.path === point.path))]
		: available;
	const entryPoint =
		selected.entryPoint ??
		(available.some((point) => point.path === '.' && !point.conditions?.length) ? undefined : available[0]);
	const { path, kind, overload } = selected;
	const candidates = lookupPath(view, path, entryPoint);
	const matches = candidates.filter(
		(item) => (!kind || item.symbol?.kind === kind) && (!overload || item.symbol?.overload === overload),
	);
	const chosen =
		selected.id && !path.length
			? view.summary(selected.id)
			: chooseDeclaration(
					matches.flatMap((item) => item.symbol ?? []),
					selected,
				);
	const summary = chosen ?? undefined;
	const activePath =
		candidates[0]?.export.path ??
		(path.length ? path : summary ? (view.exportsOf(summary.id, { entryPoint })[0]?.export.path ?? []) : []);
	return { entryPoints, entryPoint, matches, summary, activePath, candidates };
}

export function previewRequest(href: string | null) {
	if (!href || href.length > 8_192 || !href.startsWith('/') || href.startsWith('//') || href.includes('\\')) return;
	const registry = docsRegistry(href);
	if (!registry) return;
	const url = new URL(href, 'https://grain.local');
	const id = fromSegments(url.pathname.split('/').slice(2), registry);
	if (!id || !exactVersion(id.version, registry)) return;
	const query: Query = Object.fromEntries(url.searchParams);
	query.symbol = url.searchParams.getAll('symbol');
	query.condition = url.searchParams.getAll('condition');
	const selected = selection(query);
	if (selected.id || selected.path.length) return { id, selected };
}
