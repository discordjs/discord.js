import { Declaration, inArray } from '@graindoc/aql';
import type { Symbol as ApiSymbol } from '@graindoc/model';
import { validateReferenceHref } from '@graindoc/reference/catalog';
import { NpmPage } from '@graindoc/reference/client/npm/page';
import { provideRelease } from '@graindoc/reference/client/npm/release';
import { useReexports } from '@graindoc/reference/client/preferences';
import { UnbrandedPackage } from '@graindoc/reference/components/package-mark';
import { ReferenceSkeleton } from '@graindoc/reference/components/reference-skeleton';
import { ReferencePage } from '@graindoc/reference/layout';
import type { Selection } from '@graindoc/reference/lib/types';
import { bindDeclarations, fromRows, type ReferenceRows } from '@graindoc/reference/release';
import { ClientOnly, useHydrated } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { useEffect } from 'react';
import { site } from '../catalog';
import { db } from '../db.server';
import { decorate } from '../reference/client-notes';
import { publicDeclarationsQuery, releaseQuery } from '../routes/npm/-queries';

// Grain documentation attributes are JSON, but the model types them as unknown.
const declarationsQuery = createServerFn({ method: 'POST', strict: { output: false } })
	.validator((data: { href: string; ids: string[] }) => {
		const { ids } = data;
		if (
			!Array.isArray(ids) ||
			!ids.length ||
			ids.length > 256 ||
			ids.some((id) => typeof id !== 'string' || !id || id.length > 2048)
		)
			throw Error('Invalid IDs');
		return { href: validateReferenceHref(data.href), ids };
	})
	.handler(async ({ data: { href, ids } }) => {
		return db.all(publicDeclarationsQuery(releaseQuery(href)).where(inArray(Declaration.id, ids)));
	});

type ReferenceProps = ReferenceRows & {
	href: string;
	selected: Selection;
	declaration?: ApiSymbol;
};

export function Reference({ href, pkg, exports, declarations, selected, declaration }: ReferenceProps) {
	const model = fromRows({ pkg, exports, declarations });
	const reference = bindDeclarations(model, (ids) => declarationsQuery({ data: { href, ids } }), {
		initial: declaration,
		decorate,
	});
	const { release, details } = reference;
	const showReexports = useReexports(false);
	const ready = useHydrated();
	useEffect(() => provideRelease(reference), [reference]);

	return (
		<UnbrandedPackage value={pkg.name}>
			<ReferencePage {...{ release, details, selected, showReexports }} />
			<footer hidden data-render={release.id.version} data-ready={ready} />
		</UnbrandedPackage>
	);
}

export function ExternalPackage({ href }: { href: string }) {
	const { id, selected } = site.target(href);
	if (!id) throw Error('Unresolved reference');
	return (
		<ClientOnly fallback={<ReferenceSkeleton id={id} selected={selected} />}>
			<UnbrandedPackage value={id.name}>
				<NpmPage href={href} />
			</UnbrandedPackage>
		</ClientOnly>
	);
}
