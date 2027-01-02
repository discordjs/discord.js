import { useNavigate } from '@tanstack/react-router';
import { Search } from 'lucide-react';
import { lazy, useState } from 'react';
import type { PackageData } from '../../package.functions';
import { resourceUri } from '../../uri';
import { packageHref } from '../lib/address';
import { Dialog, DialogContent, DialogTitle } from '../primitives/dialog';
import { Reveal } from '../primitives/reveal';
import { SearchShortcut } from '../search-shortcut';
import { searchOptions, type SearchSymbol } from './search-symbols';

const SearchDialog = lazy(() => import('./search-dialog'));

interface SymbolSearchProps {
	packageData: PackageData;
}

export function SymbolSearch({ packageData }: SymbolSearchProps) {
	const [open, setOpen] = useState(false);
	const navigate = useNavigate();
	const { pkg, declarations } = packageData;
	function select({ id, path }: SearchSymbol) {
		const href = packageHref(pkg, { id, path, entryPoint: { path: pkg.metadata?.entry ?? '.' } });
		setOpen(false);
		return navigate({ href: resourceUri(href) });
	}
	return (
		<>
			<button
				type="button"
				aria-label="Search API reference"
				aria-keyshortcuts="Meta+K Control+K"
				className="quick-search mr-2 ml-auto h-8 w-[clamp(190px,25vw,380px)] max-w-none rounded-[10px] border-line bg-rail shadow-none hover:border-(--input-line) compact:mr-0 compact:w-10"
				onClick={() => setOpen(true)}
			>
				<Search />
				<span>Search API reference…</span>
				<SearchShortcut />
			</button>
			{open && (
				<Dialog open onOpenChange={setOpen}>
					<DialogContent
						showCloseButton={false}
						className="top-[13dvh] max-w-[min(600px,100vw-24px)] -translate-x-1/2 translate-y-0 transform-none p-1.5 sm:max-w-[min(600px,100vw-24px)]"
					>
						<DialogTitle className="visually-hidden">Search API reference</DialogTitle>
						<Reveal
							fallback={
								<p role="status" className="p-4 text-sm">
									Loading search…
								</p>
							}
						>
							<SearchDialog name={pkg.name} symbols={searchOptions(declarations)} selectAction={select} />
						</Reveal>
					</DialogContent>
				</Dialog>
			)}
		</>
	);
}
