import { lazy, memo, Suspense, useContext, useState } from "react";
import { Search } from "lucide-react";
import { ReferenceOptions } from "./reference-options";
import { DocSection } from "../../docs-ui/index";
import type { Event, InheritedMember } from "@graindoc/model";
import type { ReferenceProps } from "../lib/types.ts";
import { TypeLink } from "./type-link";
import { ApiTable } from "./api-table";
import { Identifier } from "../../docs-ui/index";
import { LinkedType } from "./signature-tables";

// The symbol already has the event data. Split the table renderer so the
// declaration, section anchor and filter can hydrate independently of the rows.
const EventRows = lazy(() => import("./event-rows"));

export const EventsTable = memo(function EventsTable({
  events,
  view,
  hrefFor,
}: ReferenceProps & { events?: Event[] }) {
  const { filterEvents } = useContext(ReferenceOptions);
  const [filter, setFilter] = useState("");
  if (!events?.length) return null;
  const searchable = filterEvents && events.length > 12;
  const query = filter.trim().toLowerCase();
  const visible =
    searchable && query ? events.filter((event) => event.name.toLowerCase().includes(query)) : events;
  const tools = searchable ? (
    <label className="event-filter">
      <Search aria-hidden="true" size={15} />
      <input
        type="search"
        aria-label="Filter events"
        placeholder="Filter events…"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />
    </label>
  ) : undefined;
  return (
    <DocSection id="events" title="Events" tools={tools} count={filterEvents ? visible.length : undefined}>
      <Suspense
        fallback={
          <div role="status" aria-busy="true" className="events-pending">
            Loading events…
          </div>
        }
      >
        <EventRows events={visible} view={view} hrefFor={hrefFor} />
      </Suspense>
      {!visible.length && (
        <p role="status" className="event-empty">
          No matching events.
        </p>
      )}
    </DocSection>
  );
});

export function InheritedTable({ members, view, hrefFor }: ReferenceProps & { members?: InheritedMember[] }) {
  if (!members?.length) return null;
  return (
    <DocSection id="inherited-members" title="Inherited members">
      <ApiTable caption="Inherited members" headings={["Source", "Signature"]} className="fields-table">
        <tbody>
          {members.map((member, index) => {
            const target = member.target.target && view.summary(member.target.target);
            const title = member.target.path?.at(-1) ?? (target && target.name) ?? "Declaration";
            const signature = member.signature;
            const inline =
              signature &&
              signature.text.startsWith(title) &&
              !/[\w$]/.test(signature.text.charAt(title.length));
            const owner = inline && target && target.parent ? view.summary(target.parent) : undefined;
            const href = hrefFor(owner ? { target: owner.id } : member.target);
            const name = <Identifier text={owner?.name ?? title} />;
            const expression =
              signature &&
              view.resolveSignature(
                inline
                  ? {
                      ...signature,
                      excerpt_references: [
                        {
                          spelling: title,
                          span: [0, new TextEncoder().encode(title).length],
                          reference: member.target,
                        },
                        ...(signature.excerpt_references ?? []),
                      ],
                    }
                  : signature,
              );
            return (
              <tr key={index} className={inline ? "inline-member" : undefined}>
                <th scope="row">{href ? <TypeLink href={href}>{name}</TypeLink> : name}</th>
                <td>
                  {expression ? (
                    <code>
                      <LinkedType singleLine expression={expression} hrefFor={hrefFor} />
                    </code>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </ApiTable>
    </DocSection>
  );
}
