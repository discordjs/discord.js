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

interface ReferenceProps {
	packageData: ReferenceRows;
	href: string;
	article?: { declaration: ApiSymbol; members: ApiSymbol[] };
}

export function Reference({ href, packageData, article }: ReferenceProps) {
	const { selected } = site.target(href);
	const selection = { ...selected, id: article?.declaration.id ?? selected.id };
	const reference = fromRows(packageData);
	const { release, details } = reference;

	const symbols = new Map<string, Promise<ApiSymbol>>();
	if (article) {
		const { declaration, members } = article;
		// React.use must read the current declaration without showing a Suspense fallback.
		const ready = Object.assign(Promise.resolve(declaration), { status: 'fulfilled', value: declaration });
		symbols.set(declaration.id, ready);
		for (const member of members) symbols.set(member.id, Promise.resolve(member));
	}
	release.view.symbol = (id) => symbols.get(id) ?? getLinkedDeclaration({ data: { href, id } });

	const showReexports = useReexports(false);
	const hydrated = useHydrated();
	useEffect(() => provideRelease(reference), [reference]);

	return (
		<UnbrandedPackage value={packageData.pkg.name}>
			<ReferencePage release={release} details={details} selected={selection} showReexports={showReexports} />
			<footer hidden data-render={release.id.version} data-ready={hydrated} />
		</UnbrandedPackage>
	);
}

// Grain documentation attributes are JSON, but the model types them as unknown.
const getLinkedDeclaration = createServerFn({ method: 'POST', strict: { output: false } })
	.validator(validateDeclarationId)
	.handler(async ({ data: { href, id } }) => {
		const release = releaseQuery(site.requireRelease(href));
		const declarations = publicDeclarationsQuery(release);
		const match = await db.get(declarations.where(eq(Declaration.id, id)));
		return match && toDeclaration(match);
	});
