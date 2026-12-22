import { createFileRoute } from "@tanstack/react-router";
import { docs, ReferenceError } from "../reference/docs";

export const Route = createFileRoute("/")({
  ...docs.homeOptions,
  errorComponent: ReferenceError,
  component: () => <docs.Page {...Route.useLoaderData()} />,
});
