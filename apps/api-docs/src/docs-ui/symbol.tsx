import type * as Grain from "@graindoc/model";
import type { ReactNode } from "react";
import { SymbolHeader, Source, Event, InheritedMember, Deprecation } from "./symbols";
import { Signature, Parameter, ReturnType, GenericParameter, Heritage, TypeExpression } from "./expressions";
import { DocSection } from "./doc-section";
import { DocumentContent } from "./documentation";
import { Documentation } from "./docs";
import { useDocs } from "./provider";
import { signatureDocs } from "./lib/signature-docs.ts";
import { returnType } from "./lib/return-type.ts";

type Parts = { value: Grain.Signature; documentation?: Grain.Documentation };
const empty = { summary: "", markdown: "" };

export function Parameters({ value, documentation }: Parts) {
  const { hrefFor } = useDocs();
  if (!value.parameters?.length) return null;
  const { parameters } = signatureDocs(documentation ?? empty, value);
  return (
    <dl data-slot="parameters">
      {value.parameters.map((param, i) => (
        <div key={i}>
          <dt>
            <Parameter value={param} />
          </dt>
          <dd>
            <DocumentContent content={parameters.get(param.name)} hrefFor={hrefFor} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
export function Returns({ value, documentation }: Parts) {
  const { hrefFor } = useDocs();
  const { returns } = signatureDocs(documentation ?? empty, value);
  if (!returnType(value) && !returns.length) return null;
  return (
    <div data-slot="returns">
      <ReturnType value={value} />
      <DocumentContent content={returns} hrefFor={hrefFor} />
    </div>
  );
}

// A convenience composition. Hosts can replace every section using the
// same JSON objects without creating another context or a navigation tree.
export function Symbol({ value, children }: { value: Grain.Symbol; children?: ReactNode }) {
  const { hrefFor } = useDocs();
  const { signature, documentation } = value;
  const docs = signatureDocs(documentation, signature);
  return (
    <article data-slot="symbol" data-kind={value.kind} data-symbol={value.id}>
      {children ?? (
        <>
          <SymbolHeader value={value} />
          <Deprecation value={value.deprecation} />
          <Documentation value={docs.documentation} />
          <Signature value={signature} />
          {signature.generics?.length ? (
            <DocSection title="Type parameters">
              {signature.generics.map((generic, i) => (
                <div key={i}>
                  <GenericParameter value={generic} />
                  <DocumentContent content={docs.generics.get(generic.name)} hrefFor={hrefFor} />
                </div>
              ))}
            </DocSection>
          ) : null}
          {signature.parameters?.length ? (
            <DocSection title="Parameters">
              <Parameters value={signature} documentation={documentation} />
            </DocSection>
          ) : null}
          {returnType(signature) || docs.returns.length ? (
            <DocSection title="Returns">
              <Returns value={signature} documentation={documentation} />
            </DocSection>
          ) : null}
          {signature.declared_type && (
            <DocSection title="Type">
              <TypeExpression value={signature.declared_type} />
            </DocSection>
          )}
          {signature.heritage?.map((edge, i) => (
            <div key={i}>
              <Heritage value={edge} />
            </div>
          ))}
          {value.events?.length ? (
            <DocSection title="Events" count={value.events.length}>
              {value.events.map((event, i) => (
                <div key={i}>
                  <Event value={event} />
                </div>
              ))}
            </DocSection>
          ) : null}
          {value.inherited_members?.length ? (
            <DocSection title="Inherited members">
              {value.inherited_members.map((member, i) => (
                <InheritedMember value={member} key={i} />
              ))}
            </DocSection>
          ) : null}
          <DocumentContent content={docs.details} hrefFor={hrefFor} />
          {value.source && <Source value={value.source} />}
        </>
      )}
    </article>
  );
}
