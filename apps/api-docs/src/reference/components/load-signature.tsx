
import { previewRequest, resolveDeclaration } from "../lib/declarations.ts";
import { packageLinks } from "../lib/links.ts";
import { openRelease } from "../client/npm/release.ts";
import { displaySignature } from "../lib/typescript-view.ts";
import { CodeBlock } from "../../docs-ui/index";

export async function loadSignature(href: string, level: number) {
  if (typeof href !== "string" || !Number.isInteger(level) || !level || level < -1 || level > 6) return;
  const target = previewRequest(href);
  if (!target || target.id.ecosystem !== "npm") return;
  const release = await openRelease(target.id, target.selected.entryPoint);
  const { view } = release;
  const { summary, entryPoint } = resolveDeclaration(view, target.selected);
  const symbol = summary && (await view.symbol(summary.id));
  if (!symbol) return;
  const result = await displaySignature(
    release,
    symbol,
    level < 0 ? "simplify" : "expand",
    entryPoint,
    level > 0 ? level : 6,
  );
  if (!result) return;
  const { hrefFor } = packageLinks(release, entryPoint);
  return {
    canExpand: result.canExpand,
    limited: result.limited,
    text: result.text,
    code: (
      <CodeBlock
        signature
        text={result.text}
        expression={view.resolveType(result)}
        hrefFor={hrefFor}
        language="typescript"
      />
    ),
  };
}
