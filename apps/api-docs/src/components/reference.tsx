import { Declaration, eq } from '@graindoc/aql';
import type { Symbol as ApiSymbol } from '@graindoc/model';
import { provideRelease } from '@graindoc/reference/client/npm/release';
import { useReexports } from '@graindoc/reference/client/preferences';
import { UnbrandedPackage } from '@graindoc/reference/components/package-mark';
import { ReferencePage } from '@graindoc/reference/layout';
import { fromRows, type ReferenceRows } from '@graindoc/reference/release';
import { useHydrated } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { useEffect } from 'react';
import { site } from '../catalog';
import { db } from '../db.server';
import { toDeclaration } from '../reference/client-notes';
import { publicDeclarationsQuery, releaseQuery, validateDeclarationId } from '../reference/queries';

export interface ReferenceProps {
	packageData: ReferenceRows;
	href: string;
	article?: { declaration: ApiSymbol; members: ApiSymbol[] };
}

export function Reference({ href, packageData, article }: ReferenceProps) {
	const { selected } = site.target(href);
	const selection = { ...selected, id: article?.declaration.id ?? selected.id };
	const reference = fromRows(packageData);
	const { release, details } = reference;

	// React.use can read the loaded symbols immediately without suspending during navigation.
	const loaded = article ? [article.declaration, ...article.members] : [];
	const symbols = new Map<string, Promise<ApiSymbol>>();
	for (const symbol of loaded) {
		const resolved = Object.assign(Promise.resolve(symbol), { status: 'fulfilled', value: symbol });
		symbols.set(symbol.id, resolved);
	}
	release.view.symbol = (id) => symbols.get(id) ?? getLinkedDeclaration({ data: { href, id } });

	const showReexports = useReexports(false);
	const ready = useHydrated();
	useEffect(() => provideRelease(reference), [reference]);

	return (
		<UnbrandedPackage value={packageData.pkg.name}>
			<ReferencePage release={release} details={details} selected={selection} showReexports={showReexports} />
			<footer hidden data-render={release.id.version} data-ready={ready} />
		</UnbrandedPackage>
	);
}

// Grain documentation attributes are JSON, but the model types them as unknown.
const getLinkedDeclaration = createServerFn({ method: 'POST', strict: { output: false } })
	.validator(validateDeclarationId)
	.handler(async ({ data: { href, id } }) => {
		const declarations = publicDeclarationsQuery(releaseQuery(href));
		const match = await db.get(declarations.where(eq(Declaration.id, id)));
		return match && toDeclaration(match);
	});
