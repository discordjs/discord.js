import { queryOptions } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { connect, type Connection } from "@graindoc/crawler/aql";
import { validateReferenceHref } from "@graindoc/reference/catalog";
import { pinnedAsset } from "@graindoc/reference/paths";
import { inflate } from "@graindoc/reference/pack";
import { prepareIndex } from "@graindoc/reference/release";
import { site } from "../catalog";
import { database } from "./database.server";
import { validateIds, validateRelease, withDeclarations } from "./declarations";

const getPackage = createServerFn({ method: "GET" })
  .validator(({ href, key }: { href: string; key?: string }) => {
    const { pkg, latest } = site.requireRelease(validateReferenceHref(href));
    if (key !== undefined) validateRelease({ name: pkg.name, key });
    return { pkg, latest, key };
  })
  .handler(async ({ data: { pkg, latest, key } }) => {
    const db = database(pkg.name);
    const release = key ? { key, index: await db.index(key) } : await db.open(pkg, latest);
    if (!release.index) throw Error("Unknown release");
    return new Response(release.index, {
      headers: {
        "Content-Type": "application/octet-stream",
        "X-Release-Key": release.key,
        "Cache-Control": key ? "public,max-age=31536000,immutable" : "no-store",
      },
    });
  });

const getDeclarations = createServerFn({ method: "POST" })
  .validator(validateIds)
  .handler(({ data: { name, key, ids } }) => database(name).declarations(key, ids));

// Hydration requests the exact snapshot rendered by SSR. Only a fresh navigation resolves latest.
export function packageQuery(href: string, snapshot?: string) {
  const { pkg, latest } = site.requireRelease(href);
  const { name, version } = pkg;
  return queryOptions({
    queryKey: ["package", name, latest ? "latest" : version],
    staleTime: latest && !snapshot ? 300_000 : Infinity,
    structuralSharing: false,
    queryFn: async ({ client }) => {
      const pinned = !latest && !import.meta.env.SSR && !import.meta.env.DEV;
      if (pinned) {
        const current = client.getQueryData<PackageData>(["package", name, "latest"]);
        if (current?.reference.release.id.version === version) return current;
      }
      const asset = pinnedAsset(pkg, __EXTRACTOR__);
      const response = pinned
        ? await fetch(asset + ".index")
        : await getPackage({ data: { href: href.split(/[?#]/)[0], key: snapshot } });
      const key = pinned ? asset + ".pack" : response.headers.get("X-Release-Key");
      if (!response.ok || !key) throw Error("Missing package index");
      const index = await response.arrayBuffer();
      const model = await prepareIndex(await inflate(new Uint8Array(index)));
      if (model.release.id.name !== name || (!latest && model.release.id.version !== version))
        throw Error("Unexpected package version");
      const reference = withDeclarations(model, (ids) => getDeclarations({ data: { name, key, ids } }));
      const db = connect();
      db.attach(reference.release.view);
      return { db, snapshot: key, reference };
    },
  });
}
type PackageData = { db: Connection; snapshot: string; reference: ReturnType<typeof withDeclarations> };
