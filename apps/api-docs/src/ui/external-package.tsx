import { ClientOnly } from '@tanstack/react-router';
import { site } from '../catalog';
import { NpmPage } from '../npm/page';
import { UnbrandedPackage } from './package-mark';
import { ReferenceSkeleton } from './reference-skeleton';

interface ExternalPackageProps {
	href: string;
}

export function ExternalPackage({ href }: ExternalPackageProps) {
	const { id, selected } = site.target(href);
	if (!id) throw Error('Unresolved reference');
	return (
		<ClientOnly fallback={<ReferenceSkeleton id={id} selected={selected} />}>
			<UnbrandedPackage value={id.name}>
				<NpmPage key={id.name + '@' + id.version} id={id} selected={selected} />
			</UnbrandedPackage>
		</ClientOnly>
	);
}
