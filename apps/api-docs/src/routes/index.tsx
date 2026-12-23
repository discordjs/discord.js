import { site } from "../catalog";
import { createFileRoute } from "@tanstack/react-router";
import { loadPage } from "./npm/-load";
import { Page, pageOptions } from "./npm/-page";

export const Route = createFileRoute("/")({
  ...pageOptions,
  loader: () => loadPage(site.homeReference),
  component: () => <Page {...Route.useLoaderData()} />,
});
