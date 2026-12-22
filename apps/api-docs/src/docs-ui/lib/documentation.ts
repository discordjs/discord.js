import type { Documentation, DocNode } from "@graindoc/model";

// Some cached TypeScript fragments include a neighboring // comment and the
// opening /** delimiter. Only strip that specific prefix. Keep the parsed
// nodes after the delimiter so links and inline formatting stay intact.
function stripComment(docs: Documentation): Documentation {
  const prefix = /^(?:[ \t]*\/\/[^\n]*\n\s*)+\/\*\*[ \t]*\r?\n/;
  const match = prefix.exec(docs.markdown);
  if (!match) return docs;
  const markdown = docs.markdown.slice(match[0].length);
  const summary = markdown.split(/\n\s*\n/, 1)[0];
  const content = docs.content ?? [];
  let header = "";
  for (const [index, node] of content.entries()) {
    if (node.kind !== "paragraph" && node.kind !== "code-block") break;
    for (const [i, child] of (node.children ?? []).entries()) {
      if (child.kind === "soft-break" || child.kind === "hard-break") header += "\n";
      else if (child.kind === "text") header += child.text;
      else return docs;
      if (!header.endsWith("/**\n") && !(header.endsWith("/**") && i === (node.children?.length ?? 0) - 1))
        continue;
      const children = node.children?.slice(i + 1);
      const rest = content.slice(index + 1);
      if (children?.length) rest.unshift({ ...node, children });
      return { ...docs, markdown, summary, content: rest };
    }
    header += "\n";
  }
  return docs.content?.length ? docs : { ...docs, markdown, summary };
}

export function codePath(text?: string) {
  if (!text || !/^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*(?:\(\))?$/.test(text)) return;
  return text.replace(/\(\)$/, "").split(".");
}

function linkTarget(target: string) {
  return /^https?:\/\//i.test(target) ? { url: target } : { path: target.split(/[.#]/) };
}

// Older fragments can have a summary without the structured documentation tree.
export function fallbackNodes(summary: string): DocNode[] {
  const nodes: DocNode[] = [];
  let offset = 0;
  for (const match of summary.matchAll(
    /\{@(link|linkcode|linkplain)\s+([^\s|}]+)(?:[\s|]+([^}]*))?\}|\x60([^\x60]+)\x60/g,
  )) {
    if (match.index > offset) nodes.push({ kind: "text", text: summary.slice(offset, match.index) });
    const [, kind, target, label, code] = match;
    if (code) nodes.push({ kind: "code", text: code });
    else
      nodes.push({
        kind: "link",
        reference: linkTarget(target),
        children: [{ kind: kind === "linkcode" ? "code" : "text", text: label?.trim() || target }],
      });
    offset = match.index + match[0].length;
  }
  if (offset < summary.length) nodes.push({ kind: "text", text: summary.slice(offset) });
  return nodes;
}

// JSDoc accepts a label separated by whitespace as well as a pipe. Older
// fragments may include the label in the URL, or split a code label across
// three sibling nodes when Markdown is parsed before JSDoc.
function normalizeLinks(nodes: DocNode[]): DocNode[] {
  const result: DocNode[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (node.kind === "link") {
      const url = node.reference?.url;
      const parts = url?.match(/^(https?:\/\/\S+)\s+(.+)$/);
      if (parts && node.children?.length === 1 && node.children[0].text === url) {
        result.push({
          ...node,
          reference: { ...node.reference, url: parts[1] },
          children: [{ ...node.children[0], text: parts[2] }],
        });
      } else result.push(node);
    } else if (node.kind === "text" && node.text?.includes("{@link")) {
      const label = nodes[i + 1],
        end = nodes[i + 2];
      const open = /\{@link(?:code|plain)?\s+([^\s|}]+)[\s|]+$/.exec(node.text);
      if (open && label?.kind === "code" && end?.kind === "text" && end.text?.startsWith("}")) {
        result.push(
          ...fallbackNodes(node.text.slice(0, open.index)),
          { kind: "link", reference: linkTarget(open[1]), children: [label] },
          ...fallbackNodes(end.text.slice(1)),
        );
        i += 2;
      } else result.push(...fallbackNodes(node.text));
    } else if (node.children && node.kind !== "code-block" && node.kind !== "code") {
      result.push({ ...node, children: normalizeLinks(node.children) });
    } else result.push(node);
  }
  return result;
}

export function publicDocs(input: Documentation): Documentation {
  const docs = stripComment(input);
  if (!docs.content?.length || !docs.markdown.includes("{@link")) return docs;
  return { ...docs, content: normalizeLinks(docs.content) };
}
