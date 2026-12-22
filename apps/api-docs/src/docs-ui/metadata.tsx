import type * as Grain from "@graindoc/model";
import { Badge } from "../ui/components/badge";
import { Reference } from "./expressions";
import { SymbolKind, SymbolName } from "./symbols";
import { DocsLink } from "./provider";

export function PackageId({ value }: { value: Grain.PackageId }) {
  return (
    <span data-slot="package-id" data-ecosystem={value.ecosystem}>
      <code>{value.name}</code> <Badge variant="version">{value.version}</Badge>
    </span>
  );
}
export function EntryPoint({ value }: { value: Grain.EntryPoint }) {
  return (
    <span data-slot="entry-point">
      <code>{value.path}</code>
      {value.conditions?.map((condition) => (
        <Badge key={condition} variant="outline">
          {condition}
        </Badge>
      ))}
    </span>
  );
}
export function TypeReference({ value }: { value: Grain.TypeReference }) {
  return <Reference value={value.reference}>{value.spelling}</Reference>;
}
export function Release({ value }: { value: Grain.Release }) {
  return (
    <Badge variant="outline" data-release={value}>
      {value}
    </Badge>
  );
}
export function Visibility({ value }: { value: Grain.Visibility }) {
  return (
    <Badge variant="secondary" data-visibility={value}>
      {value}
    </Badge>
  );
}
export function Overload({ value }: { value: Grain.Symbol["overload"] }) {
  return value == null ? null : <Badge variant="count">Overload {value}</Badge>;
}
export function SymbolSummary({ value, href }: { value: Omit<Grain.SymbolSummary, "chunk">; href?: string }) {
  const content = (
    <>
      <SymbolKind value={value.kind} /> <SymbolName value={value} /> <Overload value={value.overload} />
    </>
  );
  return href ? (
    <DocsLink href={href}>{content}</DocsLink>
  ) : (
    <span data-slot="symbol-summary">{content}</span>
  );
}
export function Diagnostic({ value }: { value: Grain.Diagnostic }) {
  return (
    <div data-slot="diagnostic" data-severity={value.severity}>
      <Badge
        variant={
          value.severity === "error" ? "destructive" : value.severity === "warning" ? "warning" : "secondary"
        }
      >
        {value.severity}
      </Badge>{" "}
      <code>{value.code}</code> {value.message}
    </div>
  );
}
