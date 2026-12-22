import { createFileRoute } from "@tanstack/react-router";
import { loadReference } from "../reference/reference-loader";
import { referenceOptions, ReferenceRoute } from "../reference/reference-route";
import { homeReference } from "../catalog";
export const Route = createFileRoute("/")({
  ...referenceOptions,
  loader: () => loadReference(homeReference),
  component: () => <ReferenceRoute {...Route.useLoaderData()} />,
});
