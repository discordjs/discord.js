import { eq, Package, select, Declaration } from "@graindoc/aql";
import { createServerFn } from "@tanstack/react-start";
import { validateReferenceHref } from "@graindoc/reference/catalog";
import { site } from "../../catalog";
import { database, db } from "../../reference/database.server";
import { validateIds, validateRelease } from "../../reference/declarations";

// A hydrated page must read the exact snapshot used to render its HTML.
export const getIndex = createServerFn({ method: "GET" })
  .validator(({ href, key }: { href: string; key?: string }) => {
    const { pkg, latest } = site.requireRelease(validateReferenceHref(href));
    if (key !== undefined) validateRelease({ name: pkg.name, key });
    return { pkg, latest, key };
  })
  .handler(async ({ data: { pkg, latest, key } }) => {
    const store = database(pkg.name);
    const release = key ? { key, index: await store.index(key) } : await store.open(pkg, latest);
    if (!release.index) throw Error("Unknown release");
    return new Response(release.index, {
      headers: {
        "Content-Type": "application/octet-stream",
        "X-Release-Key": release.key,
        "Cache-Control": key ? "public,max-age=31536000,immutable" : "no-store",
      },
    });
  });

export const getDeclarations = createServerFn({ method: "POST" })
  .validator(validateIds)
  .handler(async ({ data: { name, key, ids } }) => {
    const pkg = select(Package).where(eq(Package.name, name), eq(Package.alias, key));
    const declarations = select(Declaration).from(pkg);
    const rows = await db.batch(ids.map((id) => declarations.where(eq(Declaration.id, id))));
    return rows.map((row) => {
      if (!row) throw Error("Unknown declaration");
      const { package: owner, symbolId, ...declaration } = row;
      return JSON.stringify(declaration);
    });
  });
