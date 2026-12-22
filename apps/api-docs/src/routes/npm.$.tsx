import { serveOverview } from "../reference/generate.server";
import { createFileRoute } from "@tanstack/react-router";
import { docs, headers, ReferenceError } from "../reference/docs";

export const Route = createFileRoute("/npm/$")({
  ...docs.routeOptions,
  headers,
  server: { handlers: { GET: async ({ request, next }) => (await serveOverview(request)) ?? next() } },
  errorComponent: ReferenceError,
  component: () => <docs.Page {...Route.useLoaderData()} />,
});
