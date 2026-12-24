import type { PackageId } from '@graindoc/model';
import { Suspense, use, useLayoutEffect, ViewTransition } from 'react';
import { resolveDeclaration } from '../ui/lib/declarations';
import type { Selection } from '../ui/lib/types';
import { PackageHeading } from '../ui/package-tools';
import { ReferencePage } from '../ui/reference-page';
import { ReferenceSkeleton } from '../ui/reference-skeleton';
import { useReexports } from './preferences';
import { npmPage } from './release';
import { npmTarget } from './target';

export function NpmPage({ href }: { href?: string }) {
	const { pathname, search } = new URL(href ?? globalThis.location?.href ?? '/', 'https://docs.invalid');
	const { id, selected } = npmTarget({ pathname, search });
	useLayoutEffect(() => {
		if (id)
			document.title = [selected.path.at(-1), id.name + '@' + id.version, 'discord.js'].filter(Boolean).join(' · ');
	}, [pathname, search]);
	if (!id) return <ReferenceSkeleton />;
	return (
		<Suspense key={pathname} fallback={<ReferenceSkeleton id={id} selected={selected} />}>
			<ViewTransition default="none" enter="grain-reveal">
				<PackageView id={id} selected={selected} />
			</ViewTransition>
		</Suspense>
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
	const declaration = summary ? use(release.view.symbol(summary.id)) : undefined;
	return <ReferencePage {...{ release, details, selected, showReexports, declaration }} />;
}
