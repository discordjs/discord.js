import { createFileRoute } from "@tanstack/react-router";
import { loadPage } from "./-load";
import { Page, pageOptions, serveOverview } from "./-page";

export const Route = createFileRoute("/npm/@{$scope}/$package_/$version")({
  ...pageOptions,
  loader: ({ location }) => loadPage(location.href),
  server: { handlers: { GET: async ({ request, next }) => (await serveOverview(request)) ?? next() } },
  component: () => <Page {...Route.useLoaderData()} />,
});
