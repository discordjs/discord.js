import { serveOverview } from "./-data.server";
import { createFileRoute } from "@tanstack/react-router";
import { docs, headers, ReferenceError } from "./-page";

export const Route = createFileRoute("/npm/@{$scope}/$package_/$version")({
  ...docs.routeOptions,
  headers,
  server: { handlers: { GET: async ({ request, next }) => (await serveOverview(request)) ?? next() } },
  errorComponent: ReferenceError,
  component: () => <docs.Page {...Route.useLoaderData()} />,
});
