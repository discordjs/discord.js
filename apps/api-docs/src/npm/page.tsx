import type { PackageId } from '@graindoc/model';
import { use, useLayoutEffect } from 'react';
import { resolveDeclaration } from '../ui/lib/declarations';
import type { Selection } from '../ui/lib/types';
import { PackageHeading } from '../ui/package-tools';
import { Reveal } from '../ui/primitives/reveal';
import { readDeclaration } from '../ui/read-declaration';
import { ReferencePage } from '../ui/reference-page';
import { ReferenceSkeleton } from '../ui/reference-skeleton';
import { useReexports } from './preferences';
import { npmPage } from './release';

export function NpmPage({ id, selected }: { id: PackageId; selected: Selection }) {
	const title = [selected.path.at(-1), id.name + '@' + id.version, 'discord.js'].filter(Boolean).join(' · ');
	useLayoutEffect(() => {
		document.title = title;
	}, [title]);
	return (
		<Reveal fallback={<ReferenceSkeleton id={id} selected={selected} />}>
			<PackageView id={id} selected={selected} />
		</Reveal>
	);
}
function PackageView({ id, selected }: { id: PackageId; selected: Selection }) {
	const showReexports = useReexports(false);
	const { release, details, message } = use(npmPage(id, selected.entryPoint));
	if (!release)
		return (
			<main id="main" className="reference">
				<PackageHeading id={id} details={details} />
				<section className="registry-only">
					<h2>Package overview</h2>
					<p>{details.description}</p>
					<p role="status">{message}</p>
					<button onClick={() => location.reload()}>Retry</button>
				</section>
			</main>
		);
	const { summary } = resolveDeclaration(release.view, selected);
	const declaration = summary ? readDeclaration(release.view, summary.id) : undefined;
	return <ReferencePage {...{ release, details, selected, showReexports, declaration }} />;
}
