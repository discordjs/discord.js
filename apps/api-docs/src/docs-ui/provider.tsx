"use client";
import { createContext, useContext, type ComponentProps, type ComponentType, type ReactNode } from "react";
import { createCrawler, type FragmentTypeView } from "@graindoc/crawler";
import {
  safeSymbolLink,
  type Reference,
  type Signature,
  type SymbolSummary,
  type TypeExpression,
} from "@graindoc/model";

export type HrefFor = (reference?: Reference, symbol?: SymbolSummary) => string | undefined;
export type Resolver = {
  resolveType(type: TypeExpression): FragmentTypeView;
  resolveSignature(signature: Signature): FragmentTypeView;
};
type InlineLink = { href: string; children: ReactNode };
type Options = {
  view?: Resolver;
  layoutSignature?: (source: string, value: FragmentTypeView) => FragmentTypeView;
  hrefFor?: HrefFor;
  language?: string;
  Link?: ComponentType<ComponentProps<"a">>;
  TypeLink?: ComponentType<InlineLink>;
};

// An empty index still understands Grain's UTF-8 spans and ambiguous references.
// Consumers with fragments can provide the same interface to enrich the targets.
const raw = createCrawler({ format_version: 1, packages: [] });
const defaults = {
  view: raw as Resolver,
  hrefFor: ((ref) => safeSymbolLink(ref?.link_url) ?? safeSymbolLink(ref?.url)) as HrefFor,
  language: "typescript",
};
const Context = createContext<Options & typeof defaults>(defaults);

export function DocsProvider({ children, ...options }: Options & { children: ReactNode }) {
  const parent = useContext(Context);
  return (
    <Context.Provider
      value={{
        ...parent,
        ...options,
        view: options.view ?? parent.view,
        hrefFor: options.hrefFor ?? parent.hrefFor,
        language: options.language ?? parent.language,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useDocs() {
  return useContext(Context);
}
export function DocsLink(props: ComponentProps<"a">) {
  const { Link } = useDocs();
  return Link ? <Link {...props} /> : <a {...props} />;
}
export function TypeLink(props: InlineLink) {
  const { TypeLink: Link } = useDocs();
  return Link ? <Link {...props} /> : <DocsLink {...props} className="code-reference" />;
}
