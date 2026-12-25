import type * as Grain from '@graindoc/model';
import { Suspense, type ReactNode } from 'react';
import { TypeLink } from '../type-link';
import { CodeBlock } from './code-block';
import { LinkedType } from './inline';
import { useDocs } from './provider';

export function Reference({ value, children }: { value: Grain.Reference; children?: ReactNode }) {
	const href = useDocs().hrefFor(value);
	const label = children ?? value.path?.join('.') ?? value.target ?? value.url ?? value.link_url;
	return href ? <TypeLink href={href}>{label}</TypeLink> : <>{label}</>;
}

export function TypeExpression({ value }: { value: Grain.TypeExpression }) {
	const { view, hrefFor } = useDocs();
	return (
		<code data-slot="type-expression">
			<LinkedType expression={view.resolveType(value)} hrefFor={hrefFor} />
		</code>
	);
}

export function Signature({
	value,
	fallback,
	highlight = true,
}: {
	value: Grain.Signature;
	fallback?: ReactNode;
	highlight?: boolean;
}) {
	const { view, hrefFor, language } = useDocs();
	const code = {
		signature: true,
		text: value.text,
		expression: view.resolveSignature(value),
		hrefFor,
		language,
	};
	if (!highlight) return <CodeBlock {...code} highlight={false} />;
	return (
		<Suspense fallback={fallback === undefined ? <CodeBlock {...code} highlight={false} /> : fallback}>
			<CodeBlock {...code} />
		</Suspense>
	);
}

export function DefaultValue({ value, reference }: { value: Grain.DefaultValue; reference?: Grain.Reference }) {
	return (
		<code data-slot="default-value" data-origin={value.origin}>
			{reference ? <Reference value={reference}>{value.text}</Reference> : value.text}
		</code>
	);
}
