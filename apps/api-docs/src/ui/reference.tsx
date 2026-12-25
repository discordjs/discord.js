import { useMemo } from 'react';
import { getLinkedDeclaration } from '../article.functions';
import { site } from '../catalog';
import { useReexports } from '../npm/preferences';
import { browserReader } from '../npm/release';
import type { PackageData } from '../package.functions';
import type { Article } from './lib/types';
import { UnbrandedPackage } from './package-mark';
import { ReferencePage } from './reference-page';
import { createRelease } from './release';

interface ReferenceProps {
	packageData: PackageData;
	href: string;
	article?: Article;
}

export function Reference({ href, packageData, article }: ReferenceProps) {
	const { selected } = site.target(href);
	const selection = { ...selected, id: article?.declaration.id ?? selected.id };
	const packageUri = href.split(/[?#]/)[0];
	const { release, details } = useMemo(() => {
		const reader = packageData.stored
			? browserReader(packageData.stored)
			: { symbol: (id: string) => getLinkedDeclaration({ data: { href: packageUri, id } }) };
		return createRelease(packageData, article, reader);
	}, [packageData, article, packageUri]);
	const showReexports = useReexports(false);

	return (
		<UnbrandedPackage value={packageData.pkg.name}>
			<ReferencePage
				declaration={article?.declaration}
				release={release}
				details={details}
				selected={selection}
				showReexports={showReexports}
			/>
		</UnbrandedPackage>
	);
}
