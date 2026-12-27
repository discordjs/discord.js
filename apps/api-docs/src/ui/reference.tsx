import { useMemo } from 'react';
import { serverReader } from '../article.functions';
import { site } from '../catalog';
import { toDeclaration } from '../client-notes';
import { browserReader } from '../npm/release';
import type { PackageData } from '../package.functions';
import type { Article } from './lib/types';
import { UnbrandedPackage } from './package-mark';
import { useReexports } from './reexports';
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
		const reader = packageData.stored ? browserReader(packageData.stored) : serverReader(packageUri);
		return createRelease(packageData, article, reader);
	}, [packageData, article, packageUri]);
	const showReexports = useReexports();

	return (
		<UnbrandedPackage value={packageData.pkg.name}>
			<ReferencePage
				declaration={article && toDeclaration(packageData.pkg.name, article.declaration)}
				release={release}
				details={details}
				selected={selection}
				showReexports={showReexports}
			/>
		</UnbrandedPackage>
	);
}
