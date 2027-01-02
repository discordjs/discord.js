import type * as Grain from '@graindoc/model';
import { safeSymbolLink } from '@graindoc/model';
import { DocsLink } from '../docs-link';
import { Identifier } from './identifier';

type Identity = Pick<Grain.Symbol, 'name' | 'kind'>;
export function SymbolName({ value, callable = false }: { value: Identity; callable?: boolean }) {
	return (
		<>
			<Identifier text={value.name} />
			{callable && ['method', 'function'].includes(value.kind) && (
				<span aria-hidden="true" className="call-suffix">
					()
				</span>
			)}
		</>
	);
}
export function Source({ value, href }: { value: Grain.Source; href?: string }) {
	const target = safeSymbolLink(href ?? value.url);
	const label = (
		<span className="source-file">
			{value.file}
			{value.start && ':' + value.start[0]}
		</span>
	);
	return target ? <DocsLink href={target}>{label}</DocsLink> : label;
}
