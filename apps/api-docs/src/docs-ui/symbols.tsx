import type * as Grain from "@graindoc/model";
import { safeSymbolLink } from "@graindoc/model";
import { Badge } from "../ui/components/badge";
import { Fragment, type ReactNode } from "react";
import { Identifier } from "./identifier";
import { kindInfo } from "./lib/kinds.ts";
import { DocsLink } from "./provider";
import { Parameter, Reference, Signature } from "./expressions";

type Identity = Pick<Grain.Symbol, "name" | "kind">;
export function SymbolName({ value, callable = false }: { value: Identity; callable?: boolean }) {
  return (
    <>
      <Identifier text={value.name} />
      {callable && ["method", "function"].includes(value.kind) && (
        <span aria-hidden="true" className="call-suffix">
          ()
        </span>
      )}
    </>
  );
}
export function SymbolKind({ value }: { value: string }) {
  return (
    <Badge variant="secondary" data-kind={value}>
      {kindInfo(value).label}
    </Badge>
  );
}
export function SymbolHeader({ value, children }: { value: Identity; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center gap-2" data-slot="symbol-header">
      {children ?? (
        <>
          <SymbolKind value={value.kind} />
          <h2>
            <SymbolName value={value} />
          </h2>
        </>
      )}
    </header>
  );
}
export function Source({ value, href }: { value: Grain.Source; href?: string }) {
  const target = safeSymbolLink(href ?? value.url);
  const label = (
    <span className="source-file">
      {value.file}
      {value.start && ":" + value.start[0]}
    </span>
  );
  return target ? <DocsLink href={target}>{label}</DocsLink> : label;
}
export function Deprecation({ value }: { value: Grain.Symbol["deprecation"] }) {
  if (!value) return null;
  return (
    <aside data-slot="deprecation">
      <Badge variant="warning">Deprecated{value.since && " since " + value.since}</Badge>
      {value.note && <> {value.note}</>}
    </aside>
  );
}
export function Event({ value }: { value: Grain.Event }) {
  const label = (
    <code>
      <Identifier text={value.name} />
    </code>
  );
  return (
    <span data-slot="event">
      {value.target ? <Reference value={value.target}>{label}</Reference> : label}(
      {value.parameters?.map((p, i) => (
        <Fragment key={i}>
          {i > 0 ? ", " : null}
          <Parameter value={p} />
        </Fragment>
      ))}
      )
    </span>
  );
}
export function InheritedMember({ value }: { value: Grain.InheritedMember }) {
  return (
    <div data-slot="inherited-member">
      <Reference value={value.target} />
      {value.signature && <Signature value={value.signature} />}
    </div>
  );
}
export function Export({ value }: { value: Grain.Export }) {
  return (
    <Reference value={value.target}>
      <code>
        {value.type_only ? "type " : ""}
        {value.path.join(".") || (value.glob ? "*" : value.target.target)}
      </code>
    </Reference>
  );
}
export function Relation({ value }: { value: NonNullable<Grain.Symbol["relations"]>[number] }) {
  return (
    <span data-slot="relation">
      {value.kind} <Reference value={value.target} />
    </span>
  );
}
