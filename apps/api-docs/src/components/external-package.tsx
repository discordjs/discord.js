import { NpmPage } from '@graindoc/reference/client/npm/page';
import { UnbrandedPackage } from '@graindoc/reference/components/package-mark';
import { ReferenceSkeleton } from '@graindoc/reference/components/reference-skeleton';
import { ClientOnly } from '@tanstack/react-router';
import { site } from '../catalog';

interface ExternalPackageProps {
	href: string;
}

export function ExternalPackage({ href }: ExternalPackageProps) {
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
