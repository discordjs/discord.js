import { highlightedParts } from '../docs/lib/highlighting';
import { resolveDeclaration } from './declarations';
import { packageLinks } from './links';
import { previewDocs } from './preview-docs';
import { previewMembers } from './preview-members';
import type { PreviewData, Release, Selection } from './types';

export async function preview(release: Release, selected: Selection, offset: number) {
	const { id } = release;
	const { view } = release;
	const { summary, matches, entryPoint } = resolveDeclaration(view, selected);
	const selectedSymbol = summary ?? matches[0]?.symbol;
	const symbol = selectedSymbol && (await view.symbol(selectedSymbol.id));
	if (!symbol) return null;
	const source = symbol.signature.text;
	const excerpt = source.length > 900 ? source.slice(0, 896) + ' …' : source;
	const { hrefFor } = packageLinks(release, entryPoint);
	const [[part], page] = await Promise.all([
		highlightedParts(excerpt, view.meta.language),
		previewMembers(view, symbol, entryPoint, hrefFor, offset),
	]);
	return {
		name: symbol.name,
		kind: symbol.kind,
		pkg: id.name,
		version: id.version,
		tokens: part.tokens,
		summary: previewDocs(symbol.documentation, hrefFor),
		...page,
	} satisfies PreviewData;
}
