import { createFileRoute, notFound } from "@tanstack/react-router";
import { site } from "../../catalog";
import { resolveRelease } from "../open";
import { grainHref } from "../../reference/uri";
import { declarationMetadata } from "../../data/aql";
import { packageQuery } from "../../data/packages";
import { ExternalPackage, Reference } from "../../components/reference";
import { cacheHeaders, pageHead } from "./-http";

export const Route = createFileRoute("/npm/@{-$scope}/$package/$version/$symbol/$")({
  // A scope is never a package name. Let scoped overviews match their own route.
  params: { parse: (params) => (params.package.startsWith("@") ? false : params) },
  ssr: ({ location }) => !!site.target(grainHref(location.href)).pkg,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, location }) => {
    const href = grainHref(location.href);
    const { id, pkg, latest, selected } = site.target(href);
    if (!id) return resolveRelease(href);
    if (!pkg) return { href };
    const { snapshot, db } = await context.queryClient.fetchQuery(packageQuery(href));
    const row = await db.get(declarationMetadata(selected));
    if (!row) throw notFound();
    const { id: declarationId, docs } = row.right;
    return {
      href,
      snapshot,
      latest,
      selected: { ...selected, id: declarationId },
      description: docs.summary.trim().replace(/\s+/g, " ").slice(0, 200),
    };
  },
  headers: cacheHeaders,
  head: pageHead,
  component: SymbolArticle,
});

function SymbolArticle() {
  const data = Route.useLoaderData();
  if (!data.snapshot) return <ExternalPackage href={data.href} />;
  return <Reference {...data} />;
}
