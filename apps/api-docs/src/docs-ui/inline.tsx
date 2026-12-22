import type { Parameter } from "@graindoc/model";
import type { FragmentTypeView } from "@graindoc/crawler";
import { Fragment } from "react";
import { Identifier } from "./identifier";
import { TypeLink, type HrefFor } from "./provider";
export function ParameterName({
  parameter,
  inline = false,
  python = false,
}: {
  parameter: Parameter;
  inline?: boolean;
  python?: boolean;
}) {
  return (
    <>
      <code>
        <Identifier text={`${parameter.variadic ? "..." : ""}${parameter.name}`} />
        {inline && parameter.type_text && (
          <span className="type-separator" aria-hidden="true">
            {parameter.optional && !python ? "?:" : ":"}
          </span>
        )}
      </code>
      {parameter.optional && <span className={inline ? "visually-hidden" : "field-note"}>Optional</span>}
    </>
  );
}

export function LinkedType({
  expression,
  singleLine = false,
  hrefFor,
}: {
  expression: FragmentTypeView;
  singleLine?: boolean;
  hrefFor: HrefFor;
}) {
  return expression.parts.map((part, index) => {
    const targets = [
      ...new Set(
        part.targets
          .map((target) => hrefFor(target.reference, target.symbol))
          .filter((href) => href !== undefined),
      ),
    ];
    return targets.length === 1 ? (
      <TypeLink key={index} href={targets[0]}>
        {singleLine ? part.text : <Identifier text={part.text} />}
      </TypeLink>
    ) : (
      <Fragment key={index}>{part.text}</Fragment>
    );
  });
}
