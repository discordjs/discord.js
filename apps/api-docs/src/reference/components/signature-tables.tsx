import { DocSection } from "../../docs-ui/index";

import type { Signature, Parameter, TypeExpression } from "@graindoc/model";
import type { ReferenceProps, HrefFor } from "../lib/types.ts";
import type { signatureDocs } from "../lib/signature-docs.ts";
import { returnType } from "../lib/return-type.ts";

import { DocumentContent } from "../../docs-ui/index";

import { DefaultValue, ParameterName, LinkedType, TypeExpression as Expression } from "../../docs-ui/index";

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
  const rust = view.meta.language === "rust";
  const generics = rust ? [] : (signature.generics ?? []);
  const other: [string, TypeExpression][] = [
    ...(signature.declared_type ? [["Type", signature.declared_type] as [string, TypeExpression]] : []),
    ...(rust ? [] : (signature.constraints ?? [])).map(
      (type) => ["Constraint", type] as [string, TypeExpression],
    ),
  ];
  return (
    <>
      {parameters.length > 0 && (
        <DocSection className="signature-detail" id="parameters" title="Parameters">
          <dl className="definitions">
            {parameters.map((parameter, i) => (
              <div key={i}>
                <dt>
                  <ParameterName parameter={parameter} inline python={view.meta.language === "python"} />
                </dt>{" "}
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
                </dt>{" "}
                <dd>
                  {parameter.bounds?.map((bound, j) => (
                    <span key={j}>
                      {view.meta.language === "python"
                        ? j
                          ? "or"
                          : (parameter.bounds?.length ?? 0) > 1
                            ? "One of"
                            : "Bound"
                        : "extends"}{" "}
                      <TypeText type={bound} view={view} hrefFor={hrefFor} />{" "}
                    </span>
                  ))}
                  {parameter.default && (
                    <span>
                      Default <TypeText type={parameter.default} view={view} hrefFor={hrefFor} />
                    </span>
                  )}
                  {!parameter.default &&
                    !parameter.bounds?.length &&
                    !docs.generics.get(parameter.name)?.length && (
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
                <dt>{label}</dt>{" "}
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
      return symbol && ["variable", "constant"].includes(symbol.kind) && view.exportsOf(symbol.id).length;
    });

  return (
    <>
      {(parameter.type || parameter.type_text) && (
        <TypeText type={parameter.type} fallback={parameter.type_text} view={view} hrefFor={hrefFor} />
      )}
      {view.meta.language === "python" && parameter.default?.text === "..." ? (
        <span className="field-note" aria-hidden="true">
          Optional
        </span>
      ) : parameter.default ? (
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
