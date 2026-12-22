import { createFileRoute } from "@tanstack/react-router";
import { docs, ReferenceError } from "../reference/docs";

export const Route = createFileRoute("/npm/$")({
  ...docs.routeOptions,
  errorComponent: ReferenceError,
  component: () => <docs.Page {...Route.useLoaderData()} />,
});
