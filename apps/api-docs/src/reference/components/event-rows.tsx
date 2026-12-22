import type { Event } from "@graindoc/model";
import type { ReferenceProps } from "../lib/types.ts";
import { Identifier } from "../../docs-ui/index";
import { ParameterName, ParameterType } from "./signature-tables";
import { TypeLink } from "./type-link";
import { ApiTable } from "./api-table";

export default function EventRows({ events, view, hrefFor }: ReferenceProps & { events: Event[] }) {
  return (
    <ApiTable
      caption="Events and payloads"
      headings={["Event", "Parameter", "Type"]}
      className="events-table"
    >
      {events.map((event) => {
        const href = hrefFor(event.target);
        const name = (
          <code>
            <Identifier text={event.name} />
          </code>
        );
        const title = href ? <TypeLink href={href}>{name}</TypeLink> : name;
        const parameters = event.parameters ?? [];
        return (
          <tbody key={event.name}>
            {parameters.length ? (
              parameters.map((parameter, index) => (
                <tr key={index}>
                  {index === 0 ? (
                    <th scope="rowgroup" rowSpan={parameters.length}>
                      {title}
                    </th>
                  ) : null}
                  <th scope="row">
                    <ParameterName parameter={parameter} />
                  </th>
                  <td>
                    <ParameterType parameter={parameter} view={view} hrefFor={hrefFor} />
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <th scope="row">{title}</th>
                <td colSpan={2} className="field-note-text">
                  No parameters
                </td>
              </tr>
            )}
          </tbody>
        );
      })}
    </ApiTable>
  );
}
