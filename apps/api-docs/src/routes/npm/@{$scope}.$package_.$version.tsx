import { site } from "../../catalog";
import { resolveRelease } from "../open";
import { createFileRoute } from "@tanstack/react-router";
import { getPage } from "./-functions";
import { cachedPage } from "./-preload";
import { Page, ReferenceError, cacheHeaders, pageHead, serveOverview } from "./-page";

export const Route = createFileRoute("/npm/@{$scope}/$package_/$version")({
  gcTime: 0,
  pendingMs: Infinity,
  ssr: ({ location }) => !!site.target(location.href).pkg,
  beforeLoad: (context) => {
    if (!site.target(context.location.href).id) return resolveRelease(context);
  },
  loaderDeps: ({ search }) => search,
  loader: ({ location: { href } }) => cachedPage(href) ?? getPage({ data: href }),
  server: { handlers: { GET: async ({ request, next }) => (await serveOverview(request)) ?? next() } },
  headers: cacheHeaders,
  head: pageHead,
  errorComponent: ReferenceError,
  component: () => <Page {...Route.useLoaderData()} />,
});
