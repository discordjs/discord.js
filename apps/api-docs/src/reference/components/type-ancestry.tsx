import { use } from "react";
import { DocSection } from "../../docs-ui/index";
import type { Heritage, Symbol } from "@graindoc/model";
import type { ReferenceProps } from "../lib/types.ts";
import { KindIcon } from "./docs-controls";
import { TypeText } from "./signature-tables";

function baseReference({ type }: Heritage) {
  // A type argument in Base<T> must never become the next ancestor.
  const prefix = type.text.match(/^for<[^>]+>\s+/)?.[0] ?? "";
  const start = new TextEncoder().encode(prefix).length;
  return type.references?.find(({ span }) => span?.[0] === start)?.reference;
}

type Branch = { edge: Heritage; children?: Branch[] };
type Ancestry = { negative?: boolean; receiver?: Heritage; parents: Branch[] };
type View = ReferenceProps["view"];
// Cache the hierarchy data, not JSX or the URL resolver. Rerenders and
// navigation can then reuse it while links reflect the current entry point.
const trees = new WeakMap<View, WeakMap<Symbol, { promise: Promise<Ancestry>; value?: Ancestry }>>();
export function prepareAncestry(view: View, symbol: Symbol) {
  let bySymbol = trees.get(view);
  if (!bySymbol) {
    bySymbol = new WeakMap();
    trees.set(view, bySymbol);
  }
  const cached = bySymbol.get(symbol);
  if (cached) return cached;
  const tree: { promise: Promise<Ancestry>; value?: Ancestry } = { promise: loadAncestry(view, symbol) };
  bySymbol.set(symbol, tree);
  tree.promise.then(
    (value) => {
      tree.value = value;
    },
    () => bySymbol.delete(symbol),
  );
  return tree;
}
async function loadAncestry(view: View, symbol: Symbol): Promise<Ancestry> {
  const rust = view.meta.language === "rust";
  const heritage = symbol.signature.heritage ?? [];
  const receiver =
    rust && symbol.kind === "implementation"
      ? heritage.find((edge) => edge.kind === "implementation-of")
      : undefined;
  const parents = heritage.filter((edge) => edge !== receiver);

  const negative = (symbol.extensions?.rust as { is_negative?: boolean } | undefined)?.is_negative;
  // Expand local declarations only. Always show direct edges, but keep
  // diamonds and cycles from recursively fetching the same symbol.
  const expanded = new Set([symbol.id]);
  async function branches(edges: Heritage[], depth: number): Promise<Branch[]> {
    return Promise.all(
      edges.map(async (edge) => {
        const reference = baseReference(edge);
        const id = reference?.target;
        let children;
        if (!negative && id && depth < 3 && !expanded.has(id) && expanded.size < 16) {
          expanded.add(id);
          const parent = await view.symbol(id);
          const next = parent?.signature.heritage?.filter((item) => {
            const target = baseReference(item)?.target;
            return !target || !expanded.has(target);
          });
          if (next?.length) children = await branches(next, depth + 1);
        }
        return { edge, children };
      }),
    );
  }
  return { negative, receiver, parents: await branches(parents, 1) };
}

export function TypeAncestry({ symbol, view, hrefFor }: ReferenceProps & { symbol: Symbol }) {
  if (!symbol.signature.heritage?.length) return null;
  const tree = prepareAncestry(view, symbol);
  const { negative, receiver, parents } = tree.value ?? use(tree.promise);
  if (!parents.length) return null;
  const rust = view.meta.language === "rust";
  function label(kind: string) {
    if (rust && kind === "extends") return "requires";
    if (negative && kind === "implements") return "does not implement";
    return kind;
  }

  function branches(edges: Branch[]): React.ReactNode {
    const relation = edges.every(({ edge }) => edge.kind === edges[0].edge.kind)
      ? edges[0].edge.kind
      : undefined;
    const rows = edges.map(({ edge, children }, index) => {
      const reference = baseReference(edge);
      const id = reference?.target;
      return (
        <li key={index}>
          <div className="ancestor">
            <KindIcon standalone kind={reference?.kind ?? (id ? view.summary(id)?.kind : undefined)} />
            {!relation && <span className="relation">{label(edge.kind)}</span>}
            <TypeText type={edge.type} view={view} hrefFor={hrefFor} />
            {children && branches(children)}
          </div>
        </li>
      );
    });
    return (
      <>
        {relation && <span className="relation">{label(relation)}</span>}
        <ul>{rows}</ul>
      </>
    );
  }

  return (
    <DocSection
      className="signature-detail"
      id="type-ancestry"
      title={rust ? (receiver ? "Trait implementation" : "Trait bounds") : "Type ancestry"}
    >
      <div className="ancestor ancestry-root">
        <KindIcon standalone kind={receiver ? baseReference(receiver)?.kind : symbol.kind} />
        {receiver ? (
          <TypeText type={receiver.type} view={view} hrefFor={hrefFor} />
        ) : (
          <code>{symbol.name}</code>
        )}
        {branches(parents)}
      </div>
    </DocSection>
  );
}
