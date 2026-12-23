import { env } from "cloudflare:workers";
import { pinnedAsset } from "@graindoc/reference/paths";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { site } from "../../catalog";
import { resourceUri } from "../../reference/uri";
import { resolveRelease } from "../open";
import { packageQuery } from "../../data/packages";
import { ExternalPackage, Reference } from "../../components/reference";
import { cacheHeaders, pageHead } from "./-http";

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
    const { snapshot } = await context.queryClient.fetchQuery(packageQuery(href));
    return { href, snapshot, selected, latest };
  },
  headers: cacheHeaders,
  head: pageHead,
  component: Overview,
  server: {
    handlers: {
      GET: async ({ request, next }) => {
        const url = new URL(request.url);
        if (import.meta.env.DEV || url.search || !request.headers.get("Accept")?.includes("text/html"))
          return next();
        if (
          ["Authorization", "Cookie", "Range", "X-TSR-ServerFn", "Upgrade"].some((h) =>
            request.headers.has(h),
          )
        )
          return next();
        const pin = site.pinnedPackage(url.pathname);
        if (!pin) return next();
        const asset = await env.ASSETS.fetch(new URL(pinnedAsset(pin, __EXTRACTOR__) + ".html", url));
        if (!asset.ok) return next();
        const headers = new Headers(asset.headers);
        headers.set("X-Grain-HTML", "STATIC");
        return new Response(asset.body, { headers });
      },
    },
  },
});

function Overview() {
  const data = Route.useLoaderData();
  if (!data.snapshot) return <ExternalPackage href={data.href} />;
  return <Reference {...data} />;
}
