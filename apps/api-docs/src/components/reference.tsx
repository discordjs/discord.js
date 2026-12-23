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
import { addClientDescription } from '../reference/client-notes';
import { publicDeclarationsQuery, releaseQuery, validateDeclarationId } from '../reference/queries';

export interface ReferenceProps {
	packageData: ReferenceRows;
	href: string;
	article?: { declaration: ApiSymbol; members: ApiSymbol[] };
}

export function Reference({ href, packageData, article }: ReferenceProps) {
	const { selected } = site.target(href);
	const selection = article ? { ...selected, id: article.declaration.id } : selected;
	const reference = fromRows(packageData);
	const { release, details } = reference;

	// Grain asks for symbols by ID. Only follow links back to the server when needed.
	const symbols = new Map<string, Promise<ApiSymbol>>();
	if (article) {
		const { declaration, members } = article;
		// React reads the article with use(). Mark it ready to avoid a loading flash on navigation.
		const resolved = Object.assign(Promise.resolve(declaration), { status: 'fulfilled', value: declaration });
		symbols.set(declaration.id, resolved);
		for (const member of members) symbols.set(member.id, Promise.resolve(member));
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
		if (!match) return;
		const { package: pkg, ...declaration } = match;
		addClientDescription(pkg, declaration);
		return declaration;
	});
