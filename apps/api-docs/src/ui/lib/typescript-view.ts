import type { EntryPoint, Symbol } from '@graindoc/model';
import { typescriptSignature, type TypeView } from '@graindoc/model/typescript';
import { openRelease } from '../../npm/release';
import { previewRequest, resolveDeclaration } from './declarations';
import { packageLinks } from './links';
import type { Release } from './types';

export async function displaySignature(release: Release, owner: Symbol, mode: TypeView, point?: EntryPoint, depth = 6) {
	if (release.view.meta.language !== 'typescript') return;
	// A failed local expansion leaves the original signature intact.
	if (release.typeView) return release.typeView(owner.id, mode, depth);
	const { default: ts } = await import('typescript');
	const packages = new Map<string, Promise<Release>>();
	const origins = new Map<string, [Release, EntryPoint | undefined]>();
	const context = (symbol: Symbol) => origins.get(symbol.id) ?? [release, point];
	const known = new Map<string, Promise<Symbol | undefined>>();
	function load(pkg: Release, id: string, entry?: EntryPoint) {
		if (!known.has(id)) {
			origins.set(id, [pkg, entry]);
			known.set(id, pkg.view.symbol(id));
		}
		return known.get(id)!;
	}
	const result = await typescriptSignature(
		ts,
		owner,
		mode,
		async (ref, current) => {
			const [pkg, entry] = context(current);
			if (ref.target && pkg.view.summary(ref.target)) return load(pkg, ref.target, entry);
			if (!ref.package || ref.package.name === 'typescript') return;
			const href = packageLinks(pkg, entry).hrefFor(ref);
			const target = href && previewRequest(href);
			if (!target || target.id.ecosystem !== 'npm') return;
			const { id, selected } = target;
			const key = JSON.stringify([id, selected.entryPoint]);
			if (!packages.has(key)) {
				if (packages.size >= 3) return;
				packages.set(key, openRelease(id, selected.entryPoint));
			}
			try {
				const dep = await packages.get(key)!;
				const choice = resolveDeclaration(dep.view, selected);
				return choice.summary && load(dep, choice.summary.id, choice.entryPoint);
			} catch {
				// Leave the original link intact when a dependency has no usable declarations.
				return undefined;
			}
		},
		async (current) => {
			const [pkg, entry] = context(current);
			const fields = pkg.view
				.membersOf(current.id)
				.filter(
					(symbol) =>
						symbol.visibility === 'public' &&
						!symbol.hidden &&
						['property', 'method', 'index-signature', 'call-signature'].includes(symbol.kind),
				);
			if (fields.length > 48) return;
			return (await Promise.all(fields.map((field) => load(pkg, field.id, entry)))).filter((row): row is Symbol =>
				Boolean(row),
			);
		},
		depth,
	);
	// Retarget surviving names from a foreign alias to its own package.
	for (const link of result.references ?? []) {
		const id = link.reference.target;
		if (!id || release.view.summary(id)) continue;
		for (const [pkg, entry] of origins.values()) {
			if (!pkg.view.summary(id)) continue;
			const url = packageLinks(pkg, entry).hrefFor(link.reference);
			if (url) link.reference = { ...link.reference, link_url: url };
			break;
		}
	}
	return result;
}
