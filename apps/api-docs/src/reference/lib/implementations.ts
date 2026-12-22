import type { Symbol } from "@graindoc/model";
import type { ReferenceProps } from "./types.ts";

const groups = new Map([
  ["direct", "Direct"],
  ["blanket", "Blanket"],
  ["auto", "Auto"],
]);

export function crateImplementations(
  symbol: Symbol,
  { view, hrefFor }: ReferenceProps,
) {
  if (view.meta.language !== "rust") return [];
  const rust = symbol.extensions?.rust as
    | {
        implementations?: { kind: string; target: string; label: string }[];
      }
    | undefined;
  const rows = [];
  const seen = new Set<string>();
  for (const { kind, target, label } of rust?.implementations ?? []) {
    const group = groups.get(kind);
    if (!group || seen.has(target)) continue;
    const item = view.summary(target);
    if (
      !item ||
      item.hidden ||
      item.kind !== "implementation" ||
      !view.exportsOf(target).length
    )
      continue;
    const href = hrefFor({ target }, item);
    if (!href) continue;
    seen.add(item.id);
    rows.push({ id: item.id, text: label, signature: item.name, href, group });
  }
  const order = [...groups.values()];
  return rows.sort(
    (a, b) =>
      order.indexOf(a.group) - order.indexOf(b.group) ||
      a.text.localeCompare(b.text),
  );
}

export function implementationTitle(symbol: Symbol) {
  const edges = symbol.signature.heritage;
  const trait = edges?.find((edge) => edge.kind === "implements");
  const receiver = edges?.find((edge) => edge.kind === "implementation-of");
  if (!trait || !receiver) return symbol.name;
  const name = (edge: typeof trait) =>
    edge.type.references?.find((ref) => ref.span?.[0] === 0)?.spelling ??
    edge.type.text;
  const negative = (symbol.extensions?.rust as { is_negative?: boolean })
    ?.is_negative;
  return (negative ? "!" : "") + name(trait) + " for " + name(receiver);
}
