import { createFileRoute } from "@tanstack/react-router";
import { loader, Page, ReferenceError, cacheHeaders, pageHead } from "./npm/-page";

export const Route = createFileRoute("/")({
  loader,
  headers: cacheHeaders,
  head: pageHead,
  errorComponent: ReferenceError,
  component: () => <Page page={Route.useLoaderData()} />,
});
