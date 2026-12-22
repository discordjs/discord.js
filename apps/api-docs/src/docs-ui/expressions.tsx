import type * as Grain from "@graindoc/model";
import { Fragment, Suspense, type ReactNode } from "react";
import { CodeBlock } from "./code-block";
import { LinkedType, ParameterName } from "./inline";
import { useDocs, TypeLink } from "./provider";
import { returnType } from "./lib/return-type.ts";

export function Reference({ value, children }: { value: Grain.Reference; children?: ReactNode }) {
  const href = useDocs().hrefFor(value);
  const label = children ?? value.path?.join(".") ?? value.target ?? value.url ?? value.link_url;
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

export function DefaultValue({
  value,
  reference,
}: {
  value: Grain.DefaultValue;
  reference?: Grain.Reference;
}) {
  return (
    <code data-slot="default-value" data-origin={value.origin}>
      {reference ? <Reference value={reference}>{value.text}</Reference> : value.text}
    </code>
  );
}

export function Parameter({ value }: { value: Grain.Parameter }) {
  const { language } = useDocs();
  return (
    <span data-slot="parameter">
      <ParameterName parameter={value} inline python={language === "python"} />
      {value.type && !value.type_text && <code>{value.optional && language !== "python" ? "?:" : ":"}</code>}
      {(value.type || value.type_text) && (
        <>
          {" "}
          <TypeExpression value={value.type ?? { text: value.type_text }} />
        </>
      )}
      {value.default && (
        <>
          {" "}
          = <DefaultValue value={value.default} />
        </>
      )}
    </span>
  );
}

export function GenericParameter({ value }: { value: Grain.GenericParameter }) {
  const { language } = useDocs();
  if (language !== "typescript" || (!value.bounds?.length && !value.default))
    return <code>{value.declaration || value.name}</code>;
  return (
    <span data-slot="generic-parameter">
      <code>{value.name}</code>
      {value.bounds?.map((bound, i) => (
        <Fragment key={i}>
          {i ? " & " : " extends "}
          <TypeExpression value={bound} />
        </Fragment>
      ))}
      {value.default && (
        <>
          {" "}
          = <TypeExpression value={value.default} />
        </>
      )}
    </span>
  );
}

export function Heritage({ value }: { value: Grain.Heritage }) {
  return (
    <span data-slot="heritage">
      {value.kind} <TypeExpression value={value.type} />
    </span>
  );
}
export function ReturnType({ value }: { value: Grain.Signature }) {
  const result = returnType(value);
  return result ? <TypeExpression value={result} /> : null;
}
