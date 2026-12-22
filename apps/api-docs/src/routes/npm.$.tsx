import { createFileRoute } from "@tanstack/react-router";
import { loadReference } from "../reference-loader";
import { referenceOptions, ReferenceRoute } from "../reference-route";
export const Route = createFileRoute("/npm/$")({
  ...referenceOptions,
  loaderDeps: ({ search }) => search,
  loader: ({ location }) => loadReference(location.href),
  component: () => <ReferenceRoute {...Route.useLoaderData()} />,
});
