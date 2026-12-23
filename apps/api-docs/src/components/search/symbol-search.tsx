import { SearchShortcut } from '@graindoc/reference/components/search-shortcut';
import { useMatch } from '@tanstack/react-router';
import { Search } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';

const SearchDialog = lazy(() => import('./search-dialog'));

export function SymbolSearch() {
	const [open, setOpen] = useState(false);
	// The home and package loaders already fetched the summaries we search.
	const homePackage = useMatch({ from: '/', shouldThrow: false, select: (match) => match.loaderData?.packageData });
	const release = useMatch({
		from: '/npm/@{-$scope}/$package/{-$version}',
		shouldThrow: false,
		select: (match) => match.loaderData,
	});
	const packageData = release ?? homePackage;
	if (!packageData) return null;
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
				<Suspense fallback={null}>
					<SearchDialog packageData={packageData} onOpenChange={setOpen} />
				</Suspense>
			)}
		</>
	);
}
