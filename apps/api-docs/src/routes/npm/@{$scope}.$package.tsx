import { createFileRoute } from "@tanstack/react-router";
import { docs, headers, ReferenceError } from "./-page";

export const Route = createFileRoute("/npm/@{$scope}/$package")({
  ...docs.routeOptions,
  headers,
  errorComponent: ReferenceError,
  component: () => <docs.Page {...Route.useLoaderData()} />,
});
