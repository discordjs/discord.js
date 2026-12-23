import { createFileRoute, redirect } from "@tanstack/react-router";
import { ReferenceBody } from "@graindoc/reference/layout";
import { site } from "../../catalog";
import { resourceUri } from "../../reference/uri";
import { resolveRelease } from "../open";
import { releaseQuery } from "./-release";
import { ExternalPackage, PackageLayout, ReferenceError } from "./-layout";
import { cacheHeaders, pageHead, serveOverview } from "./-http";

export const Route = createFileRoute("/npm/@{-$scope}/$package/{-$version}")({
  ssr: ({ location }) => !!site.target(location.href).pkg,
  beforeLoad: ({ location: { href } }) => {
    const uri = resourceUri(href);
    if (uri !== href) throw redirect({ href: uri, replace: true });
    if (!site.target(href).id) return resolveRelease(href);
  },
  loaderDeps: ({ search }) => search,
  loader: async ({ context, location: { href } }) => {
    const { pkg, latest, selected } = site.target(href);
    if (!pkg) return { href };
    const { key } = await context.queryClient.fetchQuery(releaseQuery(href));
    return { href, key, selected, latest, found: true };
  },
  server: { handlers: { GET: async ({ request, next }) => (await serveOverview(request)) ?? next() } },
  headers: cacheHeaders,
  head: pageHead,
  errorComponent: ReferenceError,
  component: Overview,
});

function Overview() {
  const { href, key, selected } = Route.useLoaderData();
  if (!key) return <ExternalPackage href={href} />;
  return (
    <PackageLayout href={href} releaseKey={key} selected={selected}>
      <ReferenceBody />
    </PackageLayout>
  );
}
