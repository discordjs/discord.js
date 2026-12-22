import { DocSection } from "../../docs-ui/index";
import type { Symbol, TypeExpression } from "@graindoc/model";
import type { ReferenceProps } from "../lib/types.ts";
import type { signatureDocs } from "../lib/signature-docs.ts";
import { DocumentContent } from "../../docs-ui/index";
import { TypeText } from "./signature-tables";

interface RustArgument {
  parameter: string | null;
  kind: string;
  value: TypeExpression;
}

export function RustParameters({
  symbol,
  view,
  hrefFor,
  docs,
}: ReferenceProps & {
  symbol: Symbol;
  docs: ReturnType<typeof signatureDocs>;
}) {
  const { generics = [], constraints = [] } = symbol.signature;
  const native = symbol.extensions?.rust as
    | { trait_arguments?: RustArgument[]; receiver_arguments?: RustArgument[] }
    | undefined;
  const sections = [
    {
      id: "trait-arguments",
      label: "Trait arguments",
      args: native?.trait_arguments,
    },
    {
      id: "type-arguments",
      label: "Receiver arguments",
      args: native?.receiver_arguments,
    },
  ];
  const remaining = new Set(constraints);
  const parameters = generics.map((parameter) => {
    const predicates = constraints.filter((predicate) =>
      predicate.text.startsWith(parameter.name + ": "),
    );
    for (const predicate of predicates) remaining.delete(predicate);
    return { parameter, predicates };
  });
  return (
    <>
      {(
        [
          ["lifetime", "lifetimes", "Lifetimes"],
          ["type", "type-parameters", "Type parameters"],
          ["const", "const-parameters", "Const parameters"],
        ] as const
      ).map(([kind, id, title]) => {
        const matching = parameters.filter(
          ({ parameter }) => parameter.kind === kind,
        );
        if (!matching.length) return null;
        return (
          <DocSection
            key={kind}
            className="signature-detail"
            id={id}
            title={title}
          >
            <dl className="definitions">
              {matching.map(({ parameter, predicates }) => (
                <div key={parameter.name} className="rust-param">
                  <dt>
                    {predicates.length &&
                    !parameter.bounds?.length &&
                    !parameter.default ? (
                      <TypeText
                        type={predicates[0]}
                        view={view}
                        hrefFor={hrefFor}
                      />
                    ) : (
                      <code>{parameter.name}</code>
                    )}
                  </dt>
                  <dd>
                    {parameter.bounds?.map((bound, index) => (
                      <span key={index}>
                        {index ? " + " : ": "}
                        <TypeText type={bound} view={view} hrefFor={hrefFor} />
                      </span>
                    ))}
                    {parameter.default && (
                      <>
                        {" "}
                        ={" "}
                        <TypeText
                          type={parameter.default}
                          view={view}
                          hrefFor={hrefFor}
                        />
                      </>
                    )}
                    {predicates
                      .slice(
                        !parameter.bounds?.length && !parameter.default ? 1 : 0,
                      )
                      .map((type, i) => (
                        <div key={i}>
                          <TypeText type={type} view={view} hrefFor={hrefFor} />
                        </div>
                      ))}
                    <DocumentContent
                      content={docs.generics.get(parameter.name)}
                      hrefFor={hrefFor}
                    />
                  </dd>
                </div>
              ))}
            </dl>
          </DocSection>
        );
      })}
      {remaining.size > 0 && (
        <DocSection
          className="signature-detail"
          id="where-clause"
          title="Where clause"
        >
          <div className="definitions">
            {Array.from(remaining, (type, i) => (
              <div key={i}>
                <TypeText type={type} view={view} hrefFor={hrefFor} />
              </div>
            ))}
          </div>
        </DocSection>
      )}
      {sections.map(({ id, label, args }) =>
        args?.length ? (
          <DocSection
            className="signature-detail"
            key={id}
            id={id}
            title={label}
          >
            <dl className="definitions">
              {args.map(({ parameter, kind, value }, i) => (
                <div key={i}>
                  <dt>
                    {parameter && parameter !== value.text ? (
                      <code>{parameter}</code>
                    ) : (
                      <span className="parameter-kind">
                        {kind === "constant"
                          ? "Const"
                          : kind === "lifetime"
                            ? "Lifetime"
                            : "Type"}{" "}
                        {parameter === value.text ? null : i + 1}
                      </span>
                    )}
                  </dt>{" "}
                  <dd>
                    {parameter && parameter !== value.text && (
                      <span className="type-separator">= </span>
                    )}
                    <TypeText type={value} view={view} hrefFor={hrefFor} />
                  </dd>
                </div>
              ))}
            </dl>
          </DocSection>
        ) : null,
      )}
    </>
  );
}
