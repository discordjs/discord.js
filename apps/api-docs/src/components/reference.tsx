import { Declaration, eq } from '@graindoc/aql';
import type { Symbol as ApiSymbol } from '@graindoc/model';
import { provideRelease } from '@graindoc/reference/client/npm/release';
import { useReexports } from '@graindoc/reference/client/preferences';
import { UnbrandedPackage } from '@graindoc/reference/components/package-mark';
import { ReferencePage } from '@graindoc/reference/layout';
import type { Selection } from '@graindoc/reference/lib/types';
import { fromRows, type ReferenceRows } from '@graindoc/reference/release';
import { useHydrated } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { useEffect } from 'react';
import { db } from '../db.server';
import { decorate } from '../reference/client-notes';
import { publicDeclarationsQuery, releaseQuery, validateDeclarationId } from '../reference/queries';

interface ReferenceProps {
	packageData: ReferenceRows;
	href: string;
	selected: Selection;
	declaration?: ApiSymbol;
	members?: ApiSymbol[];
}

export function Reference({ href, packageData, selected, declaration, members = [] }: ReferenceProps) {
	const reference = fromRows(packageData);
	const { release, details } = reference;
	// The route already loaded the article and its members. Only linked types need a lookup.
	const symbols = new Map(members.map((member) => [member.id, Promise.resolve(member)]));
	// React reads this promise with use(). The loader has already resolved the article.
	if (declaration) {
		const article = Object.assign(Promise.resolve(declaration), { status: 'fulfilled', value: declaration });
		symbols.set(declaration.id, article);
	}
	release.view.symbol = (id) => symbols.get(id) ?? getLinkedDeclaration({ data: { href, id } });
	const showReexports = useReexports(false);
	const ready = useHydrated();
	useEffect(() => provideRelease(reference), [reference]);

	return (
		<UnbrandedPackage value={packageData.pkg.name}>
			<ReferencePage release={release} details={details} selected={selected} showReexports={showReexports} />
			<footer hidden data-render={release.id.version} data-ready={ready} />
		</UnbrandedPackage>
	);
}

// Grain documentation attributes are JSON, but the model types them as unknown.
const getLinkedDeclaration = createServerFn({ method: 'POST', strict: { output: false } })
	.validator(validateDeclarationId)
	.handler(async ({ data: { href, id } }) => {
		const match = await db.get(publicDeclarationsQuery(releaseQuery(href)).where(eq(Declaration.id, id)));
		if (!match) return;
		const { package: pkg, ...declaration } = match;
		decorate(pkg, declaration);
		return declaration;
	});
