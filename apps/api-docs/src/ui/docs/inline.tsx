import type { FragmentTypeView } from '@graindoc/crawler';
import type { Parameter } from '@graindoc/model';
import { Fragment } from 'react';
import type { HrefFor } from '../lib/types';
import { TypeLink } from '../type-link';
import { Identifier } from './identifier';
export function ParameterName({ parameter, inline = false }: { parameter: Parameter; inline?: boolean }) {
	return (
		<>
			<code>
				<Identifier text={`${parameter.variadic ? '...' : ''}${parameter.name}`} />
				{inline && parameter.type_text && (
					<span className="type-separator" aria-hidden="true">
						{parameter.optional ? '?:' : ':'}
					</span>
				)}
			</code>
			{parameter.optional && <span className={inline ? 'visually-hidden' : 'field-note'}>Optional</span>}
		</>
	);
}

export function LinkedType({
	expression,
	singleLine = false,
	hrefFor,
}: {
	expression: FragmentTypeView;
	singleLine?: boolean;
	hrefFor: HrefFor;
}) {
	return expression.parts.map((part, index) => {
		const targets = [
			...new Set(
				part.targets.map((target) => hrefFor(target.reference, target.symbol)).filter((href) => href !== undefined),
			),
		];
		return targets.length === 1 ? (
			<TypeLink key={index} href={targets[0]}>
				{singleLine ? part.text : <Identifier text={part.text} />}
			</TypeLink>
		) : (
			<Fragment key={index}>{part.text}</Fragment>
		);
	});
}
