import { createFileRoute } from "@tanstack/react-router";
import { loadReference } from "../reference-loader";
import { referenceOptions, ReferenceRoute } from "../reference-route";
import { target } from "../selection";
import { resolveRelease } from "../resolve";

export const Route = createFileRoute("/npm/$")({
  ...referenceOptions,
  ssr: ({ location }) => !!target(location.href).id,
  beforeLoad: (ctx) => {
    if (!target(ctx.location.href).id) return resolveRelease(ctx);
  },
  loaderDeps: ({ search }) => search,
  loader: ({ location }) => loadReference(location.href),
  component: () => <ReferenceRoute {...Route.useLoaderData()} />,
});
