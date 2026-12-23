import { Declaration, inArray } from '@graindoc/aql';
import type { Symbol as ApiSymbol } from '@graindoc/model';
import { provideRelease } from '@graindoc/reference/client/npm/release';
import { useReexports } from '@graindoc/reference/client/preferences';
import { UnbrandedPackage } from '@graindoc/reference/components/package-mark';
import { ReferencePage } from '@graindoc/reference/layout';
import type { Selection } from '@graindoc/reference/lib/types';
import { bindDeclarations, fromRows, type ReferenceRows } from '@graindoc/reference/release';
import { useHydrated } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { useEffect } from 'react';
import { db } from '../db.server';
import { decorate } from '../reference/client-notes';
import { publicDeclarationsQuery, releaseQuery, validateDeclarationIds } from '../reference/queries';
import { MemberProvider } from './members/member-list';

interface ReferenceProps {
	packageData: ReferenceRows;
	href: string;
	selected: Selection;
	declaration?: ApiSymbol;
}

export function Reference({ href, packageData, selected, declaration }: ReferenceProps) {
	const model = fromRows(packageData);
	const reference = bindDeclarations(model, (ids) => getRelatedDeclarations({ data: { href, ids } }), {
		initial: declaration,
		decorate,
	});
	const { release, details } = reference;
	const showReexports = useReexports(false);
	const ready = useHydrated();
	useEffect(() => provideRelease(reference), [reference]);

	return (
		<UnbrandedPackage value={packageData.pkg.name}>
			<MemberProvider model={model} href={href}>
				<ReferencePage release={release} details={details} selected={selected} showReexports={showReexports} />
			</MemberProvider>
			<footer hidden data-render={release.id.version} data-ready={ready} />
		</UnbrandedPackage>
	);
}

// Grain documentation attributes are JSON, but the model types them as unknown.
const getRelatedDeclarations = createServerFn({ method: 'POST', strict: { output: false } })
	.validator(validateDeclarationIds)
	.handler(async ({ data: { href, ids } }) => {
		return db.all(publicDeclarationsQuery(releaseQuery(href)).where(inArray(Declaration.id, ids)));
	});
