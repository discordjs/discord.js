import { createFileRoute } from "@tanstack/react-router";
import { docs, serveOverview } from "./-page";

export const Route = createFileRoute("/npm/@{$scope}/$package_/$version")({
  ...docs.routeOptions,
  server: { handlers: { GET: async ({ request, next }) => (await serveOverview(request)) ?? next() } },
  component: () => <docs.Page {...Route.useLoaderData()} />,
});
