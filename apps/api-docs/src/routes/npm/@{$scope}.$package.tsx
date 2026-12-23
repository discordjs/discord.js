import { createFileRoute } from "@tanstack/react-router";
import { docs } from "./-page";

export const Route = createFileRoute("/npm/@{$scope}/$package")({
  ...docs.routeOptions,
  component: () => <docs.Page {...Route.useLoaderData()} />,
});
