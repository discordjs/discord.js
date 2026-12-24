import { useState } from 'react';
import { Command, CommandInput, CommandList, CommandGroup } from '../primitives/command';
import { SearchResult } from './search-result';
import { searchSymbols, type SearchSymbol } from './search-symbols';

interface SearchDialogProps {
	name: string;
	symbols: SearchSymbol[];
	selectAction: (symbol: SearchSymbol) => void | Promise<void>;
}

export default function SearchDialog({ name, symbols, selectAction }: SearchDialogProps) {
	const [input, setInput] = useState('');
	const results = searchSymbols(symbols, input);
	return (
		<Command shouldFilter={false}>
			<CommandInput
				className="h-10"
				autoFocus
				value={input}
				onValueChange={setInput}
				placeholder="Search classes, methods, events…"
			/>
			<CommandList className="max-h-[55dvh]">
				<CommandGroup heading={name}>
					{results.map((symbol) => (
						<SearchResult key={symbol.id} symbol={symbol} selectAction={selectAction} />
					))}
					{!results.length && <p>No matching declarations</p>}
				</CommandGroup>
			</CommandList>
		</Command>
	);
}
