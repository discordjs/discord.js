import type { Signature, Parameter, TypeExpression } from '@graindoc/model';
import { DocSection } from './docs/index';
import { DocumentContent } from './docs/index';
import { DefaultValue, ParameterName, LinkedType, TypeExpression as Expression } from './docs/index';
import { returnType } from './docs/lib/return-type';
import type { signatureDocs } from './docs/lib/signature-docs';
import type { ReferenceProps } from './lib/types';

export function SignatureTables({
	signature,
	docs,
	view,
	hrefFor,
}: ReferenceProps & {
	signature: Signature;
	docs: ReturnType<typeof signatureDocs>;
}) {
	const result = returnType(signature);
	const parameters = signature.parameters ?? [];
	const generics = signature.generics ?? [];
	const other: [string, TypeExpression][] = [
		...(signature.declared_type ? [['Type', signature.declared_type] as [string, TypeExpression]] : []),
		...(signature.constraints ?? []).map((type) => ['Constraint', type] as [string, TypeExpression]),
	];
	return (
		<>
			{parameters.length > 0 && (
				<DocSection className="signature-detail" id="parameters" title="Parameters">
					<dl className="definitions">
						{parameters.map((parameter, i) => (
							<div key={i}>
								<dt>
									<ParameterName parameter={parameter} inline />
								</dt>{' '}
								<dd>
									<ParameterType parameter={parameter} signature={signature} view={view} hrefFor={hrefFor} />
									<DocumentContent content={docs.parameters.get(parameter.name)} hrefFor={hrefFor} />
								</dd>
							</div>
						))}
					</dl>
				</DocSection>
			)}
			{(result || docs.returns.length > 0) && (
				<DocSection className="signature-detail" id="returns" title="Returns">
					{result && (
						<div className="return-type">
							<TypeText type={result} view={view} hrefFor={hrefFor} />
						</div>
					)}
					<DocumentContent content={docs.returns} hrefFor={hrefFor} />
				</DocSection>
			)}
			{generics.length > 0 && (
				<DocSection className="signature-detail" id="type-parameters" title="Type parameters">
					<dl className="definitions">
						{generics.map((parameter, i) => (
							<div key={i}>
								<dt>
									<code>{parameter.name}</code>
								</dt>{' '}
								<dd>
									{parameter.bounds?.map((bound, j) => (
										<span key={j}>
											extends <TypeText type={bound} view={view} hrefFor={hrefFor} />{' '}
										</span>
									))}
									{parameter.default && (
										<span>
											Default <TypeText type={parameter.default} view={view} hrefFor={hrefFor} />
										</span>
									)}
									{!parameter.default && !parameter.bounds?.length && !docs.generics.get(parameter.name)?.length && (
										<span className="unconstrained">Unconstrained</span>
									)}
									<DocumentContent content={docs.generics.get(parameter.name)} hrefFor={hrefFor} />
								</dd>
							</div>
						))}
					</dl>
				</DocSection>
			)}
			{other.length > 0 && (
				<DocSection className="signature-detail" id="type-details" title="Type details">
					<dl className="definitions">
						{other.map(([label, type], i) => (
							<div key={i}>
								<dt>{label}</dt>{' '}
								<dd>
									<TypeText type={type} view={view} hrefFor={hrefFor} />
								</dd>
							</div>
						))}
					</dl>
				</DocSection>
			)}
		</>
	);
}

export { ParameterName, LinkedType };
export function ParameterType({
	parameter,
	signature,
	view,
	hrefFor,
}: ReferenceProps & { parameter: Parameter; signature?: Signature }) {
	const binding =
		parameter.default &&
		signature?.excerpt_references?.find(({ spelling, reference }) => {
			if (spelling !== parameter.default?.text || !reference.target) return false;
			const symbol = view.summary(reference.target);
			return symbol && ['variable', 'constant'].includes(symbol.kind) && view.exportsOf(symbol.id).length;
		});

	return (
		<>
			{(parameter.type || parameter.type_text) && (
				<TypeText type={parameter.type} fallback={parameter.type_text} view={view} hrefFor={hrefFor} />
			)}
			{parameter.default ? (
				<span className="field-note">
					Default <DefaultValue value={parameter.default} reference={binding?.reference} />
				</span>
			) : null}
		</>
	);
}

export function TypeText({
	type,
	fallback,
	view,
	hrefFor,
}: ReferenceProps & { type?: TypeExpression; fallback?: string }) {
	return type ? <Expression value={type} /> : <code>{fallback}</code>;
}
