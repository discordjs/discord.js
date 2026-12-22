import { Fragment } from "react";

export function Identifier({ text }: { text: string }) {
  const parts = text.split(/(?<=[a-z\d])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])|(?<=[._/:])(?=[a-zA-Z\d])/u);
  return parts.map((part, index) => (
    <Fragment key={index}>
      {index ? <wbr /> : null}
      {part}
    </Fragment>
  ));
}
