import type { Symbol as ApiSymbol } from '@graindoc/model';
import { useHydrated } from '@tanstack/react-router';
import { useEffect } from 'react';
import { getLinkedDeclaration } from '../article.functions';
import { site } from '../catalog';
import { useReexports } from '../npm/preferences';
import { provideRelease } from '../npm/release';
import type { PackageData } from '../package.functions';
import { UnbrandedPackage } from './package-mark';
import { ReferencePage } from './reference-page';
import { createRelease } from './release';

interface ReferenceProps {
	packageData: PackageData;
	href: string;
	article?: { declaration: ApiSymbol; members: ApiSymbol[] };
}

export function Reference({ href, packageData, article }: ReferenceProps) {
	const { selected } = site.target(href);
	const selection = { ...selected, id: article?.declaration.id ?? selected.id };
	const members = new Map(article?.members.map((member) => [member.id, member]));
	if (article) members.set(article.declaration.id, article.declaration);
	const packageUri = href.split(/[?#]/)[0];
	const reference = createRelease(packageData, members, (id) =>
		getLinkedDeclaration({ data: { href: packageUri, id } }),
	);
	const { release, details } = reference;
	const showReexports = useReexports(false);
	const hydrated = useHydrated();
	useEffect(() => provideRelease(reference), [reference]);

	return (
		<UnbrandedPackage value={packageData.pkg.name}>
			<ReferencePage
				declaration={article?.declaration}
				release={release}
				details={details}
				selected={selection}
				showReexports={showReexports}
			/>
			<footer hidden data-render={release.id.version} data-ready={hydrated} />
		</UnbrandedPackage>
	);
}
