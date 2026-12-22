import { use, useId, useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import { DocSection } from "@graindoc/reference/docs-ui";
import { DocsLink } from "@graindoc/reference/components/docs-link";
import { KindIcon } from "@graindoc/reference/components/docs-controls";
import type { MemberListProps } from "@graindoc/reference/components/reference-options";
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

export function MemberList(props: MemberListProps) {
  const { view } = props;
  const entries = memberEntries(props);
  const id = useId();
  const [filter, setFilter] = useState("");
  // Start all required local chunks before the first use() can suspend.
  const pending = entries.map((item) => item.symbol && view.symbol(item.symbol.id));
  const baseMethods = useBaseMethods(props);
  const query = filter.trim().toLowerCase();
  const rows = [];
  for (const [i, item] of entries.entries()) {
    const result = pending[i];
    const symbol = result && use(result);
    const { name, inherited, destination } = item;
    if (!name.toLowerCase().includes(query)) continue;
    const text = (inherited?.signature?.text ?? symbol?.signature.text)?.trim().replace(/;$/, "") || name;
    const kind = item.symbol?.kind ?? inherited?.target.kind;
    const base = !inherited && symbol && canOverride(symbol) ? baseMethods.get(methodKey(symbol)) : undefined;
    const origin = inherited
      ? (inherited.target.path?.at(-2) ?? (symbol?.parent && view.summary(symbol.parent)?.name))
      : base;
    const badge = inherited ? "Inherited" : base ? "Overrides" : undefined;
    const label =
      badge && origin ? (inherited ? "Inherited from " : "Overrides ") + origin + "." + name : badge;
    const callable = ["method", "function", "constructor"].includes(kind ?? "");
    const offset = text.indexOf(name);
    const signature =
      offset < 0 ? (
        text
      ) : (
        <>
          {text.slice(0, offset)}
          <strong>{name}</strong>
          {text.slice(offset + name.length)}
        </>
      );
    const summary =
      (symbol && memberSummary(symbol.documentation.summary || symbol.documentation.markdown)) ||
      (symbol && clientNote(view.meta.id.name, view.meta.id.version, symbol.path));

    const content = (
      <>
        <KindIcon kind={kind} />
        <span className="member-body">
          <span className="member-heading">
            <code className="member-signature">{signature}</code>
            <code className="member-name">
              <strong>{name}</strong>
              {callable && "()"}
              {item.symbol?.overload && <small>Overload {item.symbol.overload}</small>}
            </code>
            {badge && (
              <span className="member-origin" data-inherited={!!inherited} title={label}>
                {badge}
              </span>
            )}
          </span>
          {summary && (
            <span className="member-description" id={id + "-" + i}>
              {summary}
            </span>
          )}
        </span>
        {destination && <ChevronRight size={15} aria-hidden="true" />}
      </>
    );
    rows.push(
      <li key={i}>
        {destination ? (
          <DocsLink
            className="member-row"
            href={destination}
            aria-describedby={summary ? id + "-" + i : undefined}
            aria-label={
              (item.symbol?.overload ? name + " (" + item.symbol.overload + ")" : name) +
              (label ? ", " + label : "")
            }
          >
            {content}
          </DocsLink>
        ) : (
          <div className="member-row">{content}</div>
        )}
      </li>,
    );
  }
  return (
    <DocSection
      id="members"
      title="Members"
      count={rows.length}
      tools={
        entries.length > 12 && (
          <label className="event-filter">
            <Search aria-hidden="true" size={15} />
            <input
              type="search"
              aria-label="Filter members"
              placeholder="Filter members…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </label>
        )
      }
    >
      <ul className="member-list">{rows}</ul>
      {!rows.length && (
        <p role="status" className="event-empty">
          No matching members.
        </p>
      )}
    </DocSection>
  );
}
