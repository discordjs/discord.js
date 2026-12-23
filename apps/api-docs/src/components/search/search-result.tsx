import { KindIcon } from '@graindoc/reference/components/docs-controls';
import { CommandItem } from '@graindoc/reference/ui/command';
import type { SearchSymbol } from './search-symbols';

interface SearchResultProps {
	symbol: SearchSymbol;
	onSelect: (symbol: SearchSymbol) => void;
}

export function SearchResult({ symbol, onSelect }: SearchResultProps) {
	return (
		<CommandItem
			className="min-h-8.5 cursor-pointer px-3 wrap-anywhere data-[selected=true]:bg-tint data-[selected=true]:text-brand [&>svg:last-child]:hidden"

			value={symbol.id}
			onSelect={() => onSelect(symbol)}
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
