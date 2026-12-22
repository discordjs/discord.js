import type { FragmentPackage } from "@graindoc/crawler";
import type { EntryPoint, Symbol, SymbolSummary } from "@graindoc/model";
import type { HrefFor, PreviewMember } from "./types.ts";
import { highlightedParts } from "./highlighting.ts";

const containers = new Set([
  "class",
  "interface",
  "struct",
  "union",
  "trait",
  "enum",
  "enum-member",
  "namespace",
]);
const fields = new Set([
  "property",
  "field",
  "struct-field",
  "enum-member",
  "associated-type",
  "associated-constant",
]);
const excluded = new Set(["implementation", "type-parameter", "const-parameter", "lifetime-parameter"]);
const pageSize = 48;

// Resolve only one page of declarations per hover. Large namespaces can span
// hundreds of chunks, and implementation lists belong on the full type page.
export async function previewMembers(
  view: FragmentPackage,
  owner: Symbol,
  entryPoint: EntryPoint | undefined,
  hrefFor: HrefFor,
  offset = 0,
) {
  const entries = new Map<string, SymbolSummary>();
  if (containers.has(owner.kind)) {
    const path = view.exportsOf(owner.id, { entryPoint })[0]?.export.path;
    const items = path
      ? view.children(path, { entryPoint }).map((item) => item.symbol)
      : view.membersOf(owner.id);
    for (const item of items) {
      if (item && !item.hidden && item.visibility === "public" && !excluded.has(item.kind))
        entries.set(item.id, item);
    }
  }
  const ordered = [...entries.values()].sort(
    (a, b) => Number(fields.has(b.kind)) - Number(fields.has(a.kind)),
  );
  const rows = await Promise.all(
    ordered.slice(offset, offset + pageSize).map((item) => view.symbol(item.id)),
  );
  if (owner.kind === "enum" && entries.size <= pageSize)
    rows.sort((a, b) => (a?.source?.start[0] ?? 0) - (b?.source?.start[0] ?? 0));
  const members: PreviewMember[] = await Promise.all(
    rows.flatMap((row) => {
      if (!row) return [];
      return [member(row, view.meta.language, hrefFor)];
    }),
  );
  return { members, memberCount: entries.size };
}

async function member(row: Symbol, language: string, hrefFor: HrefFor): Promise<PreviewMember> {
  const source =
    row.kind === "property" && language === "python" && row.signature.result_type
      ? row.name + ": " + row.signature.result_type.text
      : row.signature.text || row.name;
  const line =
    source
      .slice(0, 400)
      .trim()
      .replace(/\s*\n\s*/g, " ") + (source.length > 400 ? "…" : "");
  const tail = line.slice(row.name.length);
  const named = line.startsWith(row.name) && /^(?:\??:|\s*=|\(|$)/.test(tail);
  const [part] = await highlightedParts(named ? tail : line, language);
  return {
    name: row.name,
    named,
    kind: row.kind,
    href: hrefFor({ target: row.id }),
    tokens: part.tokens,
  };
}
