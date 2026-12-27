import type { PackageExport } from '@graindoc/crawler';
import type { Symbol as ApiSymbol } from '@graindoc/model';
import { useHydrated, useRouter } from '@tanstack/react-router';
import { useActionState } from 'react';
import { AdjacentExports } from './adjacent-exports';
import { Breadcrumbs } from './breadcrumbs';
import { CopyAction } from './copy-action';
import { DeclarationContent } from './declaration-content';
import { DocsLink } from './docs-link';
import { DocsProvider } from './docs/index';
import { packageHref } from './lib/address';
import { resolveDeclaration } from './lib/declarations';
import { visibleExport, exportKind, exportSource, navigationItems, publicPath, rootExports } from './lib/exports';
import { dependencyGroups, packageLinks } from './lib/links';
import type { Release, Selection, Details, PackageKey } from './lib/types';
import { MobileExports } from './mobile-exports';
import { OnThisPage } from './on-this-page';
import { PackageOverview } from './package-overview';
import { PackageHeading, PackageLinks, PackageActions } from './package-tools';
import { Reveal } from './primitives/reveal';
import { ReferenceContext } from './reference-context';
import { DeclarationSkeleton } from './reference-skeleton';
import { SymbolRail } from './symbol-rail';
import { TypePreviews } from './type-link';

// The article can hydrate after the surrounding layout. Announce readiness
// from its own boundary so the filter controls are interactive.
function Ready({ version }: { version: string }) {
	const hydrated = useHydrated();
	return <footer hidden data-render={version} data-ready={hydrated} />;
}

function BasicTypes({ retry }: { retry?: Release['retryImport'] }) {
	const labels = {
		idle: 'Retry full import',
		failed: 'Import failed. Retry',
		limited: 'Full types unavailable. Retry',
	};
	const [status, refresh, pending] = useActionState(async (): Promise<keyof typeof labels> => {
		try {
			await retry?.();
		} catch {
			return 'failed';
		}
		return 'limited';
	}, 'idle');
	return (
		<form action={refresh} className="summary" role="status">
			Basic TypeScript view. Some type links and inherited members are unavailable.{' '}
			{retry && <button disabled={pending}>{pending ? 'Importing…' : labels[status]}</button>}
		</form>
	);
}

export interface ReferencePageProps {
	declaration?: ApiSymbol;
	release: Release;
	showReexports: boolean;
	selected: Selection;
	details: Details;
}

export function ReferencePage({ declaration, release, showReexports, selected, details }: ReferencePageProps) {
	const router = useRouter();
	const { id, view } = release;
	const { entryPoints, entryPoint, matches, summary, activePath, candidates } = resolveDeclaration(view, selected);
	const { search } = selected;
	const registry = view.meta.extensions?.registry as { declarations?: PackageKey; simplified?: boolean } | undefined;
	const types = registry?.declarations;
	const { dependencies, hrefFor } = packageLinks(release, entryPoint);
	const members = declaration && activePath.length ? view.children(activePath, { entryPoint }) : [];
	const roots = rootExports(view, entryPoint);

	const overview = packageHref(id, { entryPoint });
	const path = publicPath(activePath, summary?.name);
	const onOverview = !activePath.length && !selected.id;
	function href(entry: PackageExport) {
		return entry.symbol
			? packageHref(id, {
					entryPoint: entry.export.entry_point,
					path: entry.export.path,
					id: entry.symbol.id,
				})
			: hrefFor(entry.export.target);
	}
	// Simple, unique roots already identify their declaration. Share the same
	// URL and page cache with direct ?symbol= links. Keep IDs for ambiguous paths.
	const seen = new Set<string>();
	const ambiguous = new Set<string>();
	for (const item of roots) {
		const name = item.export.path.at(-1);
		if (!name) continue;
		if (seen.has(name)) ambiguous.add(name);
		seen.add(name);
	}
	function railHref(item: PackageExport) {
		const parts = item.export.path;
		const name = parts.at(-1);
		if (
			item.symbol &&
			name &&
			!ambiguous.has(name) &&
			name.length <= 256 &&
			(parts.length === 1 || (parts.length === 2 && parts[0] === 'export='))
		) {
			return packageHref(id, {
				entryPoint: item.export.entry_point,
				path: [name],
			});
		}
		return href(item);
	}
	const hasReexports = roots.some(exportSource);
	const visible = hasReexports && !showReexports ? roots.filter((item) => visibleExport(item)) : roots;
	const items = navigationItems(visible, railHref, summary, path);
	const rail = {
		items,
		searchAction(data: FormData) {
			const query = new URLSearchParams();
			for (const [key, value] of data) query.append(key, String(value));
			return router.navigate({ href: packageHref(id) + '?' + query });
		},
		entryPoint,
		overview,
		onOverview,
		search,
	};
	const variants = candidates.filter((item) => item.symbol?.kind === summary?.kind && item.symbol?.overload);
	return (
		<main id="main" className="reference">
			<DocsProvider view={view} hrefFor={hrefFor} language={view.meta.language}>
				<TypePreviews key={overview} current={{ release, entryPoint }}>
					<div className="reference-grid">
						<div className="package-sidebar">
							<PackageHeading id={id} details={details} points={entryPoints} entryPoint={entryPoint}>
								<MobileExports selection={packageHref(id, selected)}>
									<div className="package-actions">
										<PackageActions id={id} details={details} points={entryPoints} entryPoint={entryPoint} />
									</div>
									<SymbolRail {...rail} mobile />
								</MobileExports>
							</PackageHeading>
							<div className="desktop-export-rail">
								<SymbolRail {...rail} />
							</div>
						</div>
						<div className="reference-content">
							<div className="article-toolbar">
								<Breadcrumbs
									id={id}
									overview={overview}
									summary={summary}
									entryPoint={entryPoint}
									activePath={activePath}
									path={path}
									linkKind={Boolean(summary && visible.some((item) => exportKind(item) === summary.kind))}
									search={search}
								/>
								{search ? <DocsLink href={overview}>Clear search</DocsLink> : <CopyAction label="Copy link" />}
							</div>
							{registry?.simplified && <BasicTypes retry={release.retryImport} />}
							{declaration ? (
								<Reveal fallback={<DeclarationSkeleton />}>
									<DeclarationContent
										key={declaration.id}
										declaration={declaration}
										members={members}
										view={view}
										hrefFor={hrefFor}
										href={href}
										variants={variants}
									/>
									<AdjacentExports items={items} />
									<Ready version={id.version} />
								</Reveal>
							) : (
								<PackageOverview
									id={id}
									details={details}
									selected={selected}
									entryPoint={entryPoint}
									path={path}
									overview={overview}
									onOverview={onOverview}
									view={view}
									roots={roots}
									matches={matches}
									href={href}
									hideReexports={hasReexports && !showReexports}
								/>
							)}
							{!declaration && <Ready version={id.version} />}
						</div>
						<aside aria-label="Reference context" className="reference-context">
							<OnThisPage />
							{!declaration && <PackageLinks details={details} types={types} />}
							<ReferenceContext
								declaration={declaration}
								hrefFor={hrefFor}
								view={view}
								showReexports={showReexports}
								groups={dependencyGroups(roots, dependencies)}
							/>
						</aside>
					</div>
				</TypePreviews>
			</DocsProvider>
		</main>
	);
}
