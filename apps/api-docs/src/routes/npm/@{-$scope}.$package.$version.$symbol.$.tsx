import { createFileRoute, notFound } from "@tanstack/react-router";
import { ReferenceBody } from "@graindoc/reference/layout";
import { site } from "../../catalog";
import { resolveRelease } from "../open";
import { grainHref } from "../../reference/uri";
import { declarationMetadata, query } from "../../reference/aql";
import { releaseQuery } from "./-release";
import { ExternalPackage, PackageLayout, ReferenceError } from "./-layout";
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
    const { key, reference } = await context.queryClient.fetchQuery(releaseQuery(href));
    const row = await query(reference.release.view, (db) => db.get(declarationMetadata(selected)));
    if (!row) throw notFound();
    const description = row.right.docs.summary.trim().replace(/\s+/g, " ").slice(0, 200);
    return { href, key, selected: { ...selected, id: row.right.id }, latest, found: true, description };
  },
  headers: cacheHeaders,
  head: pageHead,
  errorComponent: ReferenceError,
  component: SymbolArticle,
});

function SymbolArticle() {
  const { href, key, selected } = Route.useLoaderData();
  if (!key) return <ExternalPackage href={href} />;
  return (
    <PackageLayout href={href} releaseKey={key} selected={selected}>
      <ReferenceBody />
    </PackageLayout>
  );
}
