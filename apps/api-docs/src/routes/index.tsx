import { site } from "../catalog";
import { createFileRoute } from "@tanstack/react-router";
import { getPage } from "./npm/-functions";
import { cachedPage } from "./npm/-preload";
import { Page, ReferenceError, cacheHeaders, pageHead } from "./npm/-page";

export const Route = createFileRoute("/")({
  gcTime: 0,
  pendingMs: Infinity,
  loader: () => cachedPage(site.homeReference) ?? getPage({ data: site.homeReference }),
  headers: cacheHeaders,
  head: pageHead,
  errorComponent: ReferenceError,
  component: () => <Page {...Route.useLoaderData()} />,
});
