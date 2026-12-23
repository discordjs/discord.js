import { createFileRoute } from "@tanstack/react-router";
import { loadPage } from "./-load";
import { Page, pageOptions } from "./-page";

export const Route = createFileRoute("/npm/$package")({
  ...pageOptions,
  loader: ({ location }) => loadPage(location.href),
  component: () => <Page {...Route.useLoaderData()} />,
});
