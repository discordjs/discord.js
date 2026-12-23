import { packageHref } from '@graindoc/reference/lib/address';
import type { ReferenceRows } from '@graindoc/reference/release';
import { Command, CommandInput, CommandList, CommandGroup } from '@graindoc/reference/ui/command';
import { Dialog, DialogContent, DialogTitle } from '@graindoc/reference/ui/dialog';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { resourceUri } from '../../reference/uri';
import { SearchResult } from './search-result';
import { searchOptions, searchSymbols, type SearchSymbol } from './search-symbols';

interface SearchDialogProps {
	packageData: ReferenceRows;
	onOpenChange: (open: boolean) => void;
}

export default function SearchDialog({ packageData, onOpenChange }: SearchDialogProps) {
	const [input, setInput] = useState('');
	const navigate = useNavigate();
	const { pkg, declarations } = packageData;
	const symbols = searchOptions(declarations);
	const results = searchSymbols(symbols, input);

	function select({ id, path }: SearchSymbol) {
		const href = packageHref(pkg, { id, path, entryPoint: { path: pkg.metadata?.entry ?? '.' } });
		onOpenChange(false);
		void navigate({ href: resourceUri(href) });
	}

	return (
		<Dialog open onOpenChange={onOpenChange}>
			<DialogContent
				showCloseButton={false}
				className="top-[13dvh] max-w-[min(600px,100vw-24px)] -translate-x-1/2 translate-y-0 transform-none p-1.5 sm:max-w-[min(600px,100vw-24px)]"
			>
				<DialogTitle className="visually-hidden">Search API reference</DialogTitle>
				<Command shouldFilter={false}>
					<CommandInput
						className="h-10"
						autoFocus
						value={input}
						onValueChange={setInput}
						placeholder="Search classes, methods, events…"
					/>
					<CommandList className="max-h-[55dvh]">
						<CommandGroup heading={pkg.name}>
							{results.map((symbol) => (
								<SearchResult key={symbol.id} symbol={symbol} onSelect={select} />
							))}
							{!results.length && <p>No matching declarations</p>}
						</CommandGroup>
					</CommandList>
				</Command>
			</DialogContent>
		</Dialog>
	);
}
