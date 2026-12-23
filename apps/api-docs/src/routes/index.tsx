import { createFileRoute } from "@tanstack/react-router";
import { docs } from "./npm/-page";

export const Route = createFileRoute("/")({
  ...docs.homeOptions,
  component: () => <docs.Page {...Route.useLoaderData()} />,
});
