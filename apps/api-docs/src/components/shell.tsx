import { LibraryProvider, SiteHeader } from '@graindoc/reference/components/library';
import { ReferenceOptions } from '@graindoc/reference/members';
import { TooltipProvider } from '@graindoc/reference/ui/tooltip';
import { useMatches } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { site } from '../catalog';
import { LibraryLinks } from './library/library-links';
import { MemberList } from './members/member-list';
import { PackageMenu } from './package-switcher/package-menu';
import { PackageTrigger } from './package-switcher/package-trigger';
import { SymbolSearch } from './search/symbol-search';

interface ShellProps {
	children: ReactNode;
}

const referenceOptions = {
	MemberList,
	distinguishSources: true,
	showKind: true,
	filterEvents: true,
	foldDependencies: true,
};

export function Shell({ children }: ShellProps) {
	const matches = useMatches();
	const page = matches.at(-1);
	// The npm layout and the home route both load the package for search.
	const loaders = matches.map((match) => match.loaderData);
	const packageData = loaders.find((data) => !!data && 'packageData' in data)?.packageData;
	const href = page?.loaderData?.href ?? page?.pathname ?? '/';
	const pathname = href.split('?')[0];
	const name = packageData?.pkg.name ?? site.target(href).id?.name;
	return (
		<TooltipProvider delay={350}>
			<LibraryProvider>
				<a href="#main" className="skip-link">
					Skip to content
				</a>
				<SiteHeader
					pathname={pathname}
					showReexports={false}
					search={!!packageData && <SymbolSearch packageData={packageData} />}
					brand={
						<span>
							discord<span className="text-brand">.js</span>
						</span>
					}
					primary={<PackageTrigger name={name} />}
					navigation={<LibraryLinks pathname={pathname} />}
				/>
				<ReferenceOptions value={referenceOptions}>{children}</ReferenceOptions>
				<PackageMenu current={name} />
			</LibraryProvider>
		</TooltipProvider>
	);
}
