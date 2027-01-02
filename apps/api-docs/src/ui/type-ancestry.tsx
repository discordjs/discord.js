import type { Ancestor } from '@graindoc/client/helpers';
import type { Symbol } from '@graindoc/model';
import { DocSection } from './docs/index';
import { KindIcon } from './kind-icon';
import type { ReferenceProps } from './lib/types';
import { TypeText } from './signature-tables';

export function TypeAncestry({ symbol, view, hrefFor }: ReferenceProps & { symbol: Symbol }) {
	if (!symbol.signature.heritage?.length) return null;
	const parents = view.ancestry;
	if (!parents.length) return null;
	function branches(edges: Ancestor[]): React.ReactNode {
		const relation = edges.every(({ edge }) => edge.kind === edges[0].edge.kind) ? edges[0].edge.kind : undefined;
		const rows = edges.map(({ edge, reference, children }, index) => {
			const id = reference?.target;
			return (
				<li key={index}>
					<div className="ancestor">
						<KindIcon standalone kind={reference?.kind ?? (id ? view.summary(id)?.kind : undefined)} />
						{!relation && <span className="relation">{edge.kind}</span>}
						<TypeText type={edge.type} view={view} hrefFor={hrefFor} />
						{children.length > 0 && branches(children)}
					</div>
				</li>
			);
		});
		return (
			<>
				{relation && <span className="relation">{relation}</span>}
				<ul>{rows}</ul>
			</>
		);
	}

	return (
		<DocSection className="signature-detail" id="type-ancestry" title="Type ancestry">
			<div className="ancestor ancestry-root">
				<KindIcon standalone kind={symbol.kind} />
				<code>{symbol.name}</code>
				{branches(parents)}
			</div>
		</DocSection>
	);
}
