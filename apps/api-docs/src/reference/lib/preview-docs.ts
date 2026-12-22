import { publicDocs, codePath, fallbackNodes } from "./documentation.ts";
import type { Documentation, DocNode } from "@graindoc/model";
import type { HrefFor, PreviewInline } from "./types.ts";

export function previewDocs(docs: Documentation, hrefFor: HrefFor): PreviewInline[] {
  docs = publicDocs(docs);
  const paragraph = docs.content?.find((node) => node.kind === "paragraph");
  const content = paragraph
    ? [paragraph]
    : fallbackNodes((docs.summary || docs.markdown || "").split(/\n\s*\n/, 1)[0].slice(0, 2048));
  let remaining = 400;
  const result: PreviewInline[] = [];
  function visit(node: DocNode, style: Omit<PreviewInline, "text">) {
    if (remaining <= 0) return;
    let next = style;
    switch (node.kind) {
      case "link":
        next = { ...style, href: hrefFor(node.reference) };
        break;
      case "code": {
        const path = codePath(node.text);
        next = { ...style, code: true, href: style.href ?? (path ? hrefFor({ path }) : undefined) };
        break;
      }
      case "emphasis":
        next = { ...style, italic: true };
        break;
      case "strong":
        next = { ...style, bold: true };
        break;
      case "strikethrough":
        next = { ...style, strike: true };
        break;
    }
    const text = node.kind === "soft-break" ? " " : node.kind === "hard-break" ? "\n" : (node.text ?? "");
    if (text) {
      result.push({ ...next, text: text.length > remaining ? text.slice(0, remaining) + "…" : text });
      remaining -= text.length;
    }
    for (const child of node.children ?? []) {
      if (remaining <= 0) break;
      visit(child, next);
    }
  }
  for (const node of content) visit(node, {});
  const see = /^@see\s+(https?:\/\/\S+)$/.exec(result.map((run) => run.text).join("").trim());
  if (see && URL.canParse(see[1])) {
    const url = new URL(see[1]);
    return [{ text: "See " }, { text: url.hostname, href: url.href }];
  }
  return result;
}
