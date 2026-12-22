import type { Symbol, SymbolSummary } from "@graindoc/model";
import type { MemberListProps } from "@graindoc/reference/components/reference-options";

export function memberEntries({ owner, entries, view, href, hrefFor }: MemberListProps) {
  const direct = entries.map((item) => ({
    name: item.symbol?.name ?? item.export.path.at(-1) ?? "",
    symbol: item.symbol,
    destination: href(item),
    inherited: undefined,
  }));
  const ids = new Set(direct.map((row) => row.symbol?.id));
  const inherited = (owner.inherited_members ?? []).flatMap((member) => {
    const target = member.target;
    if (target.target && ids.has(target.target)) return [];
    const symbol = target.target ? view.summary(target.target) : undefined;
    return [
      {
        name: target.path?.at(-1) ?? symbol?.name ?? "Declaration",
        symbol,
        destination: hrefFor(target, symbol),
        inherited: member,
      },
    ];
  });
  return [...direct, ...inherited].sort((a, b) => a.name.localeCompare(b.name, "en"));
}

// Only the class at the head of extends Base<T> contributes overrides.
// Interfaces and generic arguments may declare unrelated methods with the same name.
export function baseClass(owner: Symbol) {
  if (owner.kind !== "class") return;
  return owner.signature.heritage
    ?.find((edge) => edge.kind === "extends")
    ?.type.references?.find((ref) => ref.span?.[0] === 0)?.reference.target;
}

export function methodKey(method: Symbol) {
  const modifiers =
    method.signature.text
      .trimStart()
      .match(/^(?:(?:public|protected|private|abstract|static|override|async|declare)\s+)*/)?.[0] ?? "";
  return (modifiers.includes("static") ? "static:" : "instance:") + method.name;
}

export function canOverride(member: Pick<SymbolSummary, "kind" | "visibility" | "hidden">) {
  return member.kind === "method" && member.visibility !== "private" && !member.hidden;
}
