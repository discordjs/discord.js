import { site } from "../../catalog";
import { resolveRelease } from "../open";
import { createFileRoute } from "@tanstack/react-router";
import { loader, Page, ReferenceError, cacheHeaders, pageHead, serveOverview } from "./-page";

export const Route = createFileRoute("/npm/@{$scope}/$package_/$version")({
  ssr: ({ location }) => !!site.target(location.href).pkg,
  beforeLoad: (context) => {
    if (!site.target(context.location.href).id) return resolveRelease(context);
  },
  loaderDeps: ({ search }) => search,
  loader,
  server: { handlers: { GET: async ({ request, next }) => (await serveOverview(request)) ?? next() } },
  headers: cacheHeaders,
  head: pageHead,
  errorComponent: ReferenceError,
  component: () => <Page page={Route.useLoaderData()} />,
});
