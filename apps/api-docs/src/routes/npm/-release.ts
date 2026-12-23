import { queryOptions } from "@tanstack/react-query";
import { createIsomorphicFn } from "@tanstack/react-start";
import { pinnedAsset } from "@graindoc/reference/paths";
import { inflate } from "@graindoc/reference/pack";
import { prepareIndex, type Reference } from "@graindoc/reference/release";
import { site } from "../../catalog";
import { database } from "../../reference/database.server";
import { declarationBatches, withDeclarations } from "../../reference/declarations";
import { getIndex, getDeclarations } from "./-functions";

const readDeclarations = createIsomorphicFn()
  .server((name: string, key: string, ids: string[]) => database(name).declarations(key, ids))
  .client(async (name: string, key: string, ids: string[]) => {
    const requests = declarationBatches(ids).map((batch) =>
      getDeclarations({ data: { name, key, ids: batch } }),
    );
    return (await Promise.all(requests)).flat();
  });

type Snapshot = { key: string; reference: Reference };

// One index per package version, shared across all its symbol routes.
export function releaseQuery(href: string, renderedKey?: string) {
  const { pkg, latest } = site.requireRelease(href);
  const { name, version } = pkg;
  return queryOptions({
    queryKey: ["release", name, latest ? "latest" : version],
    staleTime: latest && !renderedKey ? 300_000 : Infinity,
    structuralSharing: false,
    queryFn: async ({ client }): Promise<Snapshot> => {
      const pinned = !latest && !import.meta.env.SSR && !import.meta.env.DEV;
      if (pinned) {
        const current = client.getQueryData<Snapshot>(["release", name, "latest"]);
        if (current?.reference.release.id.version === version) return current;
      }
      const asset = pinnedAsset(pkg, __EXTRACTOR__);
      const response = pinned
        ? await fetch(asset + ".index")
        : await getIndex({ data: { href: href.split(/[?#]/)[0], key: renderedKey } });
      const key = pinned ? asset + ".pack" : response.headers.get("X-Release-Key");
      if (!response.ok || !key) throw Error("Missing package index");
      const index = await prepareIndex(await inflate(new Uint8Array(await response.arrayBuffer())));
      if (index.release.id.name !== name || (!latest && index.release.id.version !== version))
        throw Error("Unexpected package version");
      return { key, reference: withDeclarations(index, (ids) => readDeclarations(name, key, ids)) };
    },
  });
}
