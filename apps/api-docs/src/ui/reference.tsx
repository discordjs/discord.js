import { useMemo } from 'react';
import { getLinkedDeclaration } from '../article.functions';
import { site } from '../catalog';
import { useReexports } from '../npm/preferences';
import { browserRelease } from '../npm/release';
import type { Source } from '../npm/stored';
import type { PackageData } from '../package.functions';
import type { Article } from './lib/types';
import { UnbrandedPackage } from './package-mark';
import { ReferencePage } from './reference-page';
import { createRelease } from './release';

interface ReferenceProps {
	packageData: PackageData;
	source?: Source;
	href: string;
	article?: Article;
}

export function Reference({ href, packageData, article, source }: ReferenceProps) {
	const { selected } = site.target(href);
	const selection = { ...selected, id: article?.declaration.id ?? selected.id };
	const packageUri = href.split(/[?#]/)[0];
	const { release, details } = useMemo(() => {
		if (source) return browserRelease(source, packageData, article);
		return createRelease(packageData, article, (id) => getLinkedDeclaration({ data: { href: packageUri, id } }));
	}, [source, packageData, article, packageUri]);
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
