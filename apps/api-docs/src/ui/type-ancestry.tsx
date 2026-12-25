import type { Heritage, Symbol } from '@graindoc/model';
import { DocSection } from './docs/index';
import { KindIcon } from './kind-icon';
import type { ReferenceProps } from './lib/types';
import { readDeclaration } from './read-declaration';
import { TypeText } from './signature-tables';

function baseReference({ type }: Heritage) {
	// A type argument in Base<T> must never become the next ancestor.
	const prefix = type.text.match(/^for<[^>]+>\s+/)?.[0] ?? '';
	const start = new TextEncoder().encode(prefix).length;
	return type.references?.find(({ span }) => span?.[0] === start)?.reference;
}

type Branch = { edge: Heritage; children?: Branch[] };
function ancestry(view: ReferenceProps['view'], symbol: Symbol) {
	const expanded = new Set([symbol.id]);
	function branches(edges: Heritage[], depth: number): Branch[] {
		return edges.map((edge) => {
			const id = baseReference(edge)?.target;
			if (!id || depth >= 3 || expanded.has(id) || expanded.size >= 16) return { edge };
			expanded.add(id);
			const parent = view.memberSummaries?.get(id) ?? readDeclaration(view, id);
			const next = parent?.signature.heritage?.filter((item) => {
				const target = baseReference(item)?.target;
				return !target || !expanded.has(target);
			});
			return { edge, children: next?.length ? branches(next, depth + 1) : undefined };
		});
	}
	return branches(symbol.signature.heritage ?? [], 1);
}

export function TypeAncestry({ symbol, view, hrefFor }: ReferenceProps & { symbol: Symbol }) {
	if (!symbol.signature.heritage?.length) return null;
	const parents = ancestry(view, symbol);
	if (!parents.length) return null;
	function branches(edges: Branch[]): React.ReactNode {
		const relation = edges.every(({ edge }) => edge.kind === edges[0].edge.kind) ? edges[0].edge.kind : undefined;
		const rows = edges.map(({ edge, children }, index) => {
			const reference = baseReference(edge);
			const id = reference?.target;
			return (
				<li key={index}>
					<div className="ancestor">
						<KindIcon standalone kind={reference?.kind ?? (id ? view.summary(id)?.kind : undefined)} />
						{!relation && <span className="relation">{edge.kind}</span>}
						<TypeText type={edge.type} view={view} hrefFor={hrefFor} />
						{children && branches(children)}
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
