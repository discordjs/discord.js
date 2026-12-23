import { KindIcon } from '@graindoc/reference/components/docs-controls';
import { packageHref } from '@graindoc/reference/lib/address';
import { Command, CommandInput, CommandItem, CommandList, CommandGroup } from '@graindoc/reference/ui/command';
import { Dialog, DialogContent, DialogTitle } from '@graindoc/reference/ui/dialog';
import { useNavigate, useMatches } from '@tanstack/react-router';
import { useState } from 'react';
import { resourceUri } from '../reference/uri';
import { searchOptions, searchSymbols, type SearchSymbol } from './search-symbols';

export default function SearchDialog({ setOpen }: { setOpen: (open: boolean) => void }) {
	const [input, setInput] = useState('');
	const navigate = useNavigate();
	const packageData = useMatches({
		select: (matches) => {
			for (const { loaderData } of matches) {
				if (loaderData && 'declarations' in loaderData) return loaderData;
			}
		},
	});
	if (!packageData) return null;
	const { pkg, declarations } = packageData;
	const symbols = searchOptions(declarations);
	const results = searchSymbols(symbols, input);

	function select({ id, path }: SearchSymbol) {
		const href = packageHref(pkg, { id, path, entryPoint: { path: pkg.metadata?.entry ?? '.' } });
		setOpen(false);
		void navigate({ href: resourceUri(href) });
	}

	return (
		<Dialog open onOpenChange={setOpen}>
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
							{results.map(({ symbol, label }) => (
								<CommandItem
									className="min-h-8.5 cursor-pointer px-3 wrap-anywhere data-[selected=true]:bg-tint data-[selected=true]:text-brand [&>svg:last-child]:hidden"
									key={symbol.id}
									value={symbol.id}
									onSelect={() => select(symbol)}
								>
									<KindIcon kind={symbol.kind} />
									<span>{label}</span>
									<small className="ml-auto whitespace-nowrap text-muted-foreground">
										{symbol.kind}
										{symbol.overload ? ' ' + symbol.overload : ''}
									</small>
								</CommandItem>
							))}
							{!results.length && <p>No matching declarations</p>}
						</CommandGroup>
					</CommandList>
				</Command>
			</DialogContent>
		</Dialog>
	);
}
