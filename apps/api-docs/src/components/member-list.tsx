import { useId, useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import { DocSection } from "@graindoc/reference/docs-ui";
import {
  MemberList as MemberRows,
  type MemberListProps,
  MemberItem,
  MemberRow,
  useMembers,
  type Member,
  MemberHeading,
  MemberBody,
  MemberSignature,
  MemberName,
  MemberOrigin,
  MemberDescription,
} from "@graindoc/reference/members";
import { KindIcon } from "@graindoc/reference/components/docs-controls";
import { DocsLink } from "@graindoc/reference";
import { clientNote } from "../reference/client-notes";

type MemberPreview = Pick<
  Member,
  "name" | "signature" | "href" | "kind" | "origin" | "overload" | "summary"
>;

function Signature({ name, signature }: Pick<Member, "name" | "signature">) {
  const offset = signature.indexOf(name);
  if (offset < 0) return signature;
  return (
    <>
      {signature.slice(0, offset)}
      <strong>{name}</strong>
      {signature.slice(offset + name.length)}
    </>
  );
}

function MemberTitle({ member }: { member: MemberPreview }) {
  const { name, kind, overload, origin } = member;
  const callable = kind === "method" || kind === "function" || kind === "constructor";
  return (
    <MemberHeading className="flex min-w-0 items-baseline gap-2">
      <MemberSignature className="min-w-0 whitespace-pre-wrap wrap-anywhere font-mono text-[0.82rem]/[1.55] text-muted-foreground [text-indent:2ch_hanging_each-line] compact:hidden">
        <Signature name={name} signature={member.signature} />
      </MemberSignature>
      <MemberName className="hidden min-w-0 font-mono text-sm wrap-anywhere compact:block">
        <strong>{name}</strong>
        {callable && "()"}
        {overload && <small className="ml-2.5 font-sans text-xs">Overload {overload}</small>}
      </MemberName>
      {origin && (
        <MemberOrigin
          title={origin.label}
          data-inherited={origin.badge === "Inherited"}
          className="origin-badge"
        >
          {origin.badge}
        </MemberOrigin>
      )}
    </MemberHeading>
  );
}

function MemberEntry({ member }: { member: MemberPreview }) {
  const descriptionId = useId();
  const { name, href, kind, origin, overload, summary } = member;
  const label = overload ? `${name} (${overload})` : name;
  return (
    <MemberRow
      render={href ? <DocsLink href={href} /> : undefined}
      className="member-layout [&[href]]:hover:bg-rail [&[href]]:focus-visible:bg-rail"
      aria-describedby={summary ? descriptionId : undefined}
      aria-label={href ? (origin ? `${label}, ${origin.label}` : label) : undefined}
    >
      <span className="compact:hidden">
        <KindIcon kind={kind} />
      </span>
      <MemberBody className="grid min-w-0 gap-0.5">
        <MemberTitle member={member} />
        {summary && (
          <MemberDescription className="text-[0.85rem]/[1.48] wrap-anywhere text-copy" id={descriptionId}>
            {summary}
          </MemberDescription>
        )}
      </MemberBody>
      {href && <ChevronRight className="mt-1 text-muted-foreground" size={15} aria-hidden="true" />}
    </MemberRow>
  );
}

export function MemberList(props: MemberListProps) {
  const [filter, setFilter] = useState("");
  const { rows, total } = useMembers(props, filter, clientNote);
  return (
    <DocSection
      id="members"
      title="Members"
      count={rows.length}
      tools={
        total > 12 && (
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
      <MemberRows className="m-0 list-none divide-y divide-border border-y border-border p-0">
        {rows.map((member, index) => (
          <MemberItem key={member.href ?? index}>
            <MemberEntry member={member} />
          </MemberItem>
        ))}
      </MemberRows>
      {!rows.length && (
        <p role="status" className="event-empty">
          No matching members.
        </p>
      )}
    </DocSection>
  );
}
