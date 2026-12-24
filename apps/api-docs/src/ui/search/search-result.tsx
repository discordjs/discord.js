import { startTransition } from 'react';
import { KindIcon } from '../kind-icon';
import { CommandItem } from '../primitives/command';
import type { SearchSymbol } from './search-symbols';

interface SearchResultProps {
	symbol: SearchSymbol;
	selectAction: (symbol: SearchSymbol) => void | Promise<void>;
}

export function SearchResult({ symbol, selectAction }: SearchResultProps) {
	return (
		<CommandItem
			className="min-h-8.5 cursor-pointer px-3 wrap-anywhere data-[selected=true]:bg-tint data-[selected=true]:text-brand [&>svg:last-child]:hidden"
			value={symbol.id}
			onSelect={() => startTransition(() => selectAction(symbol))}
		>
			<KindIcon kind={symbol.kind} />
			<span>{symbol.label}</span>
			<small className="ml-auto whitespace-nowrap text-muted-foreground">
				{symbol.kind}
				{symbol.overload ? ' ' + symbol.overload : ''}
			</small>
		</CommandItem>
	);
}
