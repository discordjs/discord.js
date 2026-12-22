import type { Symbol } from "@graindoc/model";
import { use } from "react";
import type { MemberListProps } from "@graindoc/reference/members";
import { baseClass, canOverride, memberEntries, methodKey } from "./member-origin";
import { clientNote, memberSummary } from "./member-summary";

function useBaseMethods({ owner, view, entries }: MemberListProps) {
  const methods = new Map<string, string>();
  const names = new Set(
    entries.flatMap((item) => (item.symbol && canOverride(item.symbol) ? [item.symbol.name] : [])),
  );
  const seen = new Set([owner.id]);
  let parentId = baseClass(owner);
  while (parentId && names.size && !seen.has(parentId)) {
    seen.add(parentId);
    const parent = view.summary(parentId);
    if (parent?.kind !== "class") break;
    const candidates = view
      .membersOf(parentId)
      .filter((member) => canOverride(member) && names.has(member.name));
    const pending = candidates.map((member) => view.symbol(member.id));
    for (const request of pending) {
      const method = use(request);
      if (method && !methods.has(methodKey(method))) methods.set(methodKey(method), parent.name);
    }
    const base = use(view.symbol(parentId));
    parentId = base && baseClass(base);
  }
  return methods;
}

type Entry = ReturnType<typeof memberEntries>[number];

function describeOrigin(
  entry: Entry,
  symbol: Symbol | undefined,
  view: MemberListProps["view"],
  methods: Map<string, string>,
) {
  const { inherited, name } = entry;
  if (inherited) {
    const parent = inherited.target.path?.at(-2) ?? (symbol?.parent && view.summary(symbol.parent)?.name);
    return { badge: "Inherited", label: parent ? `Inherited from ${parent}.${name}` : "Inherited" };
  }
  if (!symbol || !canOverride(symbol)) return;
  const parent = methods.get(methodKey(symbol));
  if (parent) return { badge: "Overrides", label: `Overrides ${parent}.${name}` };
}

export function useMembers(props: MemberListProps, filter: string) {
  const { view } = props;
  const entries = memberEntries(props);
  const query = filter.trim().toLowerCase();
  const visible = entries.filter((entry) => entry.name.toLowerCase().includes(query));
  // Start every visible chunk before reading any suspending resource.
  const pending = visible.map((entry) => entry.symbol && view.symbol(entry.symbol.id));
  const methods = useBaseMethods(props);
  const rows = [];
  for (const [index, entry] of visible.entries()) {
    const request = pending[index];
    const symbol = request && use(request);
    const signature = entry.inherited?.signature ?? symbol?.signature;
    const summary =
      symbol &&
      (memberSummary(symbol.documentation.summary || symbol.documentation.markdown) ||
        clientNote(view.meta.id.name, view.meta.id.version, symbol.path));
    rows.push({
      name: entry.name,
      href: entry.destination,
      kind: entry.symbol?.kind ?? entry.inherited?.target.kind,
      overload: entry.symbol?.overload,
      signature: signature?.text?.trim().replace(/;$/, "") || entry.name,
      origin: describeOrigin(entry, symbol, view, methods),
      summary,
    });
  }
  return { rows, total: entries.length };
}

export type Member = ReturnType<typeof useMembers>["rows"][number];
