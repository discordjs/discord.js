import { createFileRoute } from "@tanstack/react-router";
import { docs, headers, ReferenceError } from "./npm/-page";

export const Route = createFileRoute("/")({
  ...docs.homeOptions,
  headers,
  errorComponent: ReferenceError,
  component: () => <docs.Page {...Route.useLoaderData()} />,
});
