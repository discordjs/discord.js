import { publicDocs } from "./documentation.ts";
import type { Documentation, Signature, DocNode } from "@graindoc/model";
export function signatureDocs(documentation: Documentation, signature: Signature) {
  documentation = publicDocs(documentation);
  if (!documentation.content?.length)
    return {
      documentation,
      parameters: new Map<string, DocNode[]>(),
      generics: new Map<string, DocNode[]>(),
      returns: [],
      details: [],
    };
  const parameters = new Map<string, DocNode[]>(
    (signature.parameters ?? []).map((parameter) => [parameter.name, []]),
  );
  const generics = new Map<string, DocNode[]>(
    (signature.generics ?? []).map((parameter) => [parameter.name, []]),
  );
  const returns: DocNode[] = [];
  const content = [];
  const details = [];
  const examples: DocNode[] = [];
  for (const node of documentation.content) {
    const role = String(node.attributes?.role ?? "");
    const name = String(node.attributes?.name ?? "");
    if (node.kind === "section" && (role === "example" || role === "examples")) {
      examples.push(...(node.children ?? []));
      continue;
    }
    if (role === "template" && node.kind === "section") {
      const [first, ...rest] = node.children ?? [];
      const [lead, ...tail] = first?.children ?? [];
      const tag = lead?.kind === "text" && lead.text?.match(/^([\w$]+)\s+(?:-\s+)?/);
      const generic = tag ? generics.get(tag[1]) : undefined;
      if (generic && tag) {
        generic.push(
          { ...first, children: [{ ...lead, text: lead.text?.slice(tag[0].length) }, ...tail] },
          ...rest,
        );
        continue;
      }
    }
    const matching =
      node.kind === "section" &&
      (role === "param"
        ? parameters.get(name)
        : role === "typeParam"
          ? generics.get(name)
          : role === "returns"
            ? returns
            : undefined);
    if (matching) {
      matching.push(...(node.children ?? []));
    } else if (node.kind === "section" && ["see", "remarks", "param", "typeParam"].includes(role)) {
      details.push(node);
    } else {
      content.push(node);
    }
  }
  if (examples.length) {
    details.push({ kind: "section", attributes: { role: "examples" }, children: examples });
  }
  return {
    documentation: { ...documentation, content, markdown: content.length ? documentation.markdown : "" },
    parameters,
    generics,
    returns,
    details,
  };
}
