import { createFileRoute, notFound } from "@tanstack/react-router";
import { site } from "../catalog";
import { declarationMetadata } from "../data/aql";
import { packageQuery } from "../data/packages";
import { Reference } from "../components/reference";
import { cacheHeaders, pageHead } from "./npm/-http";

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    const href = site.homeReference;
    const { selected, latest } = site.target(href);
    const { snapshot, db } = await context.queryClient.fetchQuery(packageQuery(href));
    const row = await db.get(declarationMetadata(selected));
    if (!row) throw notFound();
    const { id: declarationId, docs } = row.right;
    return {
      href,
      snapshot,
      latest,
      selected: { ...selected, id: declarationId },
      description: docs.summary.trim().replace(/\s+/g, " ").slice(0, 200),
    };
  },
  headers: cacheHeaders,
  head: pageHead,
  component: Home,
});

function Home() {
  return <Reference {...Route.useLoaderData()} />;
}
