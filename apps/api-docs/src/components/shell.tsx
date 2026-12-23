import { LibraryProvider, SiteHeader } from '@graindoc/reference/components/library';
import { ReferenceOptions } from '@graindoc/reference/members';
import { TooltipProvider } from '@graindoc/reference/ui/tooltip';
import { useLocation } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { site } from '../catalog';
import { grainHref } from '../reference/uri';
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
	const location = useLocation();
	const href = location.pathname === '/' ? site.homeReference : grainHref(location.href);
	const pathname = href.split('?')[0];
	const { id, pkg } = site.target(href);
	return (
		<TooltipProvider delay={350}>
			<LibraryProvider>
				<a href="#main" className="skip-link">
					Skip to content
				</a>
				<SiteHeader
					pathname={pathname}
					showReexports={false}
					search={pkg ? <SymbolSearch /> : null}
					brand={
						<span>
							discord<span className="text-brand">.js</span>
						</span>
					}
					primary={<PackageTrigger name={id?.name} />}
					navigation={<LibraryLinks pathname={pathname} />}
				/>
				<ReferenceOptions value={referenceOptions}>{children}</ReferenceOptions>
				<PackageMenu current={id?.name} />
			</LibraryProvider>
		</TooltipProvider>
	);
}
