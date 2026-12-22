import { DocSection } from "./doc-section";
import { DocsLink } from "./provider";
import type { Documentation as Docs, DocNode } from "@graindoc/model";
import type { HrefFor } from "./provider";
import { codePath, fallbackNodes } from "./lib/documentation.ts";
import { TypeLink } from "./provider";
import { ArrowUpRight } from "lucide-react";

import { Fragment, Suspense, useId } from "react";
import { codeText } from "./lib/highlighting.ts";
import { CodeBlock } from "./code-block";

function DocHeading({ children }: { children: React.ReactNode }) {
  return <h3 id={useId()}>{children}</h3>;
}

const tags: Record<string, keyof React.JSX.IntrinsicElements> = {
  paragraph: "p",
  code: "code",
  blockquote: "blockquote",
  list: "ul",
  "ordered-list": "ol",
  "list-item": "li",
  emphasis: "em",
  strong: "strong",
  strikethrough: "del",
  "definition-list": "dl",
  "definition-term": "dt",
  definition: "dd",
  table: "table",
  "table-row": "tr",
  "table-cell": "td",
};
const roles: Record<string, string> = {
  param: "Parameter",
  typeParam: "Type parameter",
  example: "Example",
  examples: "Examples",
  returns: "Returns",
  remarks: "Remarks",
  see: "See also",
  deprecated: "Deprecated",
};

export function Documentation({ documentation, hrefFor }: { documentation: Docs; hrefFor: HrefFor }) {
  if (!documentation) return null;
  if (documentation.content?.length) {
    return <DocumentContent content={documentation.content} hrefFor={hrefFor} />;
  }
  return documentation.markdown ? (
    <p className="prose preserved-lines">{nodes(fallbackNodes(documentation.markdown), hrefFor)}</p>
  ) : null;
}

export function DocumentContent({
  content,
  hrefFor,
  className = "prose",
}: {
  content?: DocNode[];
  hrefFor: HrefFor;
  className?: string;
}) {
  return content?.length ? <div className={className}>{nodes(content, hrefFor)}</div> : null;
}

function nodes(children: DocNode[] = [], hrefFor: HrefFor): React.ReactNode {
  return children.map((node, index) => <Fragment key={index}>{renderNode(node, hrefFor)}</Fragment>);
}

export function renderNode(node: DocNode, hrefFor: HrefFor): React.ReactNode {
  const children = (
    <>
      {node.text}
      {nodes(node.children, node.kind === "link" ? () => undefined : hrefFor)}
    </>
  );
  const attributes = node.attributes ?? {};
  const role = typeof attributes.role === "string" ? attributes.role : "";
  const name = typeof attributes.name === "string" ? attributes.name : "";
  const Tag = Object.hasOwn(tags, node.kind) ? tags[node.kind] : undefined;
  if (node.kind === "code") {
    const path = codePath(node.text);
    const href = path && hrefFor({ path });
    if (href)
      return (
        <code>
          <TypeLink href={href}>{children}</TypeLink>
        </code>
      );
  }
  if (node.kind === "table") {
    const head = (node.children ?? []).filter((child) => child.kind === "table-head");
    const body = (node.children ?? []).filter((child) => child.kind !== "table-head");
    return (
      <div className="table-scroll">
        <table>
          {nodes(head, hrefFor)}
          {body.length ? <tbody>{nodes(body, hrefFor)}</tbody> : null}
        </table>
      </div>
    );
  }
  if (Tag === "ol")
    return <ol start={typeof attributes.start === "number" ? attributes.start : undefined}>{children}</ol>;
  if (Tag) return <Tag>{children}</Tag>;
  switch (node.kind) {
    case "link": {
      const href = hrefFor(node.reference);
      if (href && href.startsWith("/")) return <TypeLink href={href}>{children}</TypeLink>;
      if (href && /^https?:\/\//.test(href) && codeText(node) === href)
        return (
          <DocsLink className="external-url" href={href}>
            {href.slice(href.indexOf("//") + 2)}
            <ArrowUpRight aria-hidden="true" />
          </DocsLink>
        );
      return href ? <DocsLink href={href}>{children}</DocsLink> : children;
    }
    case "section":
    case "admonition": {
      const title = Object.hasOwn(roles, role) ? roles[role] : role;
      // Markdown headings already carry their display title in the name.
      const heading =
        name && name.toLowerCase().replaceAll(" ", "-") === role ? (
          name
        ) : name ? (
          <>
            {title} <code>{name}</code>
          </>
        ) : (
          title
        );
      if (node.kind === "section" && (title || name))
        return (
          <DocSection title={heading} className={role === "see" ? "see-also" : ""}>
            {children}
          </DocSection>
        );
      if (node.kind === "admonition")
        return (
          <aside>
            {(title || name) && (
              <DocHeading>
                {title} {name}
              </DocHeading>
            )}
            {children}
          </aside>
        );
      return <section>{children}</section>;
    }
    case "heading":
      return <DocHeading>{children}</DocHeading>;
    case "code-block": {
      const text = codeText(node);
      const language = typeof attributes.language === "string" ? attributes.language : undefined;
      return (
        <Suspense fallback={<CodeBlock text={text} language={language} highlight={false} />}>
          <CodeBlock text={text} language={language} />
        </Suspense>
      );
    }
    case "table-head":
      return (
        <thead>
          {node.children?.[0]?.kind === "table-row" ? (
            children
          ) : (
            <tr>
              {(node.children ?? []).map((cell, index) => (
                <th key={index}>
                  {cell.text}
                  {nodes(cell.children, hrefFor)}
                </th>
              ))}
            </tr>
          )}
        </thead>
      );
    case "hard-break":
      return <br />;
    case "soft-break":
      return "\n";
    case "rule":
      return <hr />;
    default:
      return children;
  }
}
