import { createFileRoute } from "@tanstack/react-router";
import { ReferenceBody } from "@graindoc/reference/layout";
import { site } from "../catalog";
import { declarationMetadata, query } from "../reference/aql";
import { releaseQuery } from "./npm/-release";
import { PackageLayout, ReferenceError } from "./npm/-layout";
import { cacheHeaders, pageHead } from "./npm/-http";

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    const href = site.homeReference;
    const { selected } = site.target(href);
    const { key, reference } = await context.queryClient.fetchQuery(releaseQuery(href));
    const row = await query(reference.release.view, (db) => db.get(declarationMetadata(selected)));
    const description = row?.right.docs.summary.trim().replace(/\s+/g, " ").slice(0, 200);
    return {
      href,
      key,
      selected: { ...selected, id: row?.right.id },
      latest: true,
      found: !!row,
      description,
    };
  },
  headers: cacheHeaders,
  head: pageHead,
  errorComponent: ReferenceError,
  component: Home,
});

function Home() {
  const { href, key, selected } = Route.useLoaderData();
  return (
    <PackageLayout href={href} releaseKey={key} selected={selected}>
      <ReferenceBody />
    </PackageLayout>
  );
}
