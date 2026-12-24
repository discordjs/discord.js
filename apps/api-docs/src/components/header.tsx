import { SiteHeader } from '@graindoc/reference/components/library';
import type { ReferenceRows } from '@graindoc/reference/release';
import { useLocation } from '@tanstack/react-router';
import { LibraryLinks } from './library/library-links';
import { PackageMenu } from './package-switcher/package-menu';
import { PackageTrigger } from './package-switcher/package-trigger';
import { SymbolSearch } from './search/symbol-search';

interface HeaderProps {
	packageData?: ReferenceRows | null;
	name?: string;
	pathname?: string;
}

export function Header({ packageData, pathname, name = packageData?.pkg.name }: HeaderProps) {
	const currentPath = useLocation({ select: (location) => location.pathname });
	return (
		<>
			<a href="#main" className="skip-link">
				Skip to content
			</a>
			<SiteHeader
				pathname={pathname ?? currentPath}
				showReexports={false}
				search={!!packageData && <SymbolSearch packageData={packageData} />}
				brand={
					<span>
						discord<span className="text-brand">.js</span>
					</span>
				}
				primary={<PackageTrigger name={name} />}
				navigation={<LibraryLinks pathname={currentPath} />}
			/>
			<PackageMenu current={name} />
		</>
	);
}
