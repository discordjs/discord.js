import { eq, Package, select, symbols as s } from "@graindoc/aql";
import { query, visible } from "../../reference/aql";
import { createServerFn } from "@tanstack/react-start";
import { validateReferenceHref } from "@graindoc/reference/catalog";
import { db, readIndex, openPage } from "../../reference/database.server";
import { validateIds, validateRelease } from "../../reference/declarations";

export const getPage = createServerFn({ method: "GET" })
  .validator(validateReferenceHref)
  .handler(async ({ data: href }) => {
    const { page, view, symbolId } = await openPage(href);
    if (!symbolId) return { href, data: page };
    const metadata = select({ docs: s.documentation })
      .from(s)
      .where(eq(s.id, symbolId), ...visible);
    const row = await query(view, (connection) => connection.get(metadata));
    const description = row?.docs.summary.trim().replace(/\s+/g, " ").slice(0, 200);
    return { href, data: { ...page, description } };
  });

function release(name: string, key: string) {
  return select(Package).where(eq(Package.name, name), eq(Package.alias, key));
}

export const getIndex = createServerFn({ method: "GET" })
  .validator(validateRelease)
  .handler(async ({ data: { name, key } }) => {
    const pkg = await db.get(release(name, key));
    const index = pkg && (await readIndex(pkg));
    if (!index) throw Error("Unknown release");
    return new Response(index, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Cache-Control": "public,max-age=31536000,immutable",
      },
    });
  });

export const getDeclarations = createServerFn({ method: "POST" })
  .validator(validateIds)
  .handler(async ({ data: { name, key, ids } }) => {
    const declarations = select(s).from(release(name, key).symbols);
    const rows = await db.batch(ids.map((id) => declarations.where(eq(s.id, id))));
    return rows.map((row) => {
      if (!row) throw Error("Unknown declaration");
      const { package: pkg, ...declaration } = row;
      return JSON.stringify(declaration);
    });
  });
