import { useLocation, useRouter } from '@tanstack/react-router';
import { Repeat2, Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { catalog } from '../catalog';
import { useReexports } from '../npm/preferences';
import type { PackageData } from '../package.functions';
import { DocsLink } from './docs-link';
import { LibraryLinks, libraryLinks } from './library/library-links';
import { PackageMenu } from './package-switcher/package-menu';
import { PackageTrigger } from './package-switcher/package-trigger';
import { SymbolSearch } from './search/symbol-search';

const packages = catalog.map(({ name }) => ({ name, href: '/npm/' + name }));

interface HeaderProps {
	packageData?: PackageData | null;
	name?: string;
}

export function Header({ packageData, name = packageData?.pkg.name }: HeaderProps) {
	const router = useRouter();
	const currentPath = useLocation({ select: (location) => location.pathname });
	const [dark, setDark] = useState(false);
	useEffect(() => {
		setDark(document.documentElement.dataset.theme === 'dark');
	}, []);
	const inDocs = Boolean(name);
	const showReexports = useReexports(false);
	useEffect(() => {
		function shortcut(event: KeyboardEvent) {
			if (event.isComposing || document.querySelector('[role="dialog"]:not([data-closed])')) return;
			const global = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
			if (
				!global &&
				(event.key !== '/' ||
					(event.target instanceof Element && event.target.closest('input,textarea,[contenteditable]')))
			)
				return;
			event.preventDefault();
			if (global && inDocs) {
				document.querySelector<HTMLButtonElement>('.quick-search')?.click();
				return;
			}
			const field = global
				? document.querySelector<HTMLInputElement>('#search')
				: document.querySelector<HTMLInputElement>('.symbol-rail input[name="q"], #search');
			if (!global && inDocs && field && !field.offsetWidth)
				document.querySelector<HTMLButtonElement>('.mobile-export-trigger')?.click();
			else if (field && inDocs) {
				field.focus();
				field.select();
			}
		}
		document.addEventListener('keydown', shortcut);
		return () => document.removeEventListener('keydown', shortcut);
	}, [inDocs, currentPath]);
	function theme() {
		const next = dark ? 'light' : 'dark';
		document.documentElement.dataset.theme = next;
		setDark(!dark);
		try {
			localStorage.setItem('grain.theme', next);
		} catch {}
	}
	return (
		<>
			<a href="#main" className="skip-link">
				Skip to content
			</a>
			<header className={'site-header' + (inDocs ? ' docs-header' : '')}>
				<div className="header-inner">
					<DocsLink href="/" className="wordmark">
						<span>
							discord<span className="text-brand">.js</span>
						</span>
					</DocsLink>
					<PackageTrigger name={name} />
					{packageData && <SymbolSearch packageData={packageData} />}
					<LibraryLinks pathname={currentPath} />
					<div className="header-tools">
						{inDocs && (
							<button
								type="button"
								className="reexports-toggle"
								role="switch"
								aria-label="Re-exports"
								aria-checked={showReexports}
								title="Include re-exports from dependencies"
								onClick={() => {
									document.cookie =
										'grain.reexports=' + (showReexports ? '0' : '1') + '; Path=/; SameSite=Lax; Max-Age=31536000';
									window.dispatchEvent(new Event('grain-preferences'));
									const url = new URL(location.href);
									if (url.searchParams.get('kind') === 're-export') url.searchParams.delete('kind');
									url.searchParams.delete('page');
									void router.navigate({ href: url.pathname + url.search + url.hash, replace: true });
								}}
							>
								<Repeat2 aria-hidden="true" />
								<span>Re-exports</span>
								<i aria-hidden="true" />
							</button>
						)}
						<button
							type="button"
							className="theme-toggle"
							onClick={theme}
							aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
						>
							{dark ? <Sun /> : <Moon />}
						</button>
					</div>
				</div>
			</header>
			<PackageMenu packages={packages} current={name} libraryLinks={libraryLinks} />
		</>
	);
}
