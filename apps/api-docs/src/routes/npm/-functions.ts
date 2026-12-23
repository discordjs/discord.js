import { eq, select, symbols as s } from "@graindoc/aql";
import { query, visible } from "../../reference/aql";
import { createServerFn } from "@tanstack/react-start";
import { validateReferenceHref } from "@graindoc/reference/tanstack-start";
import { openSelection } from "@graindoc/reference/release";
import { site } from "../../catalog";
import { database, referenceFor } from "./-data.server";
import { validateIds, validateRelease } from "./-requests";

export const getPage = createServerFn({ method: "GET" })
  .validator(validateReferenceHref)
  .handler(async ({ data: href }) => {
    const { pkg, selected, latest } = site.requireRelease(href);
    const started = Date.now();
    const db = database(pkg.name);
    const { key, index, cache } = await db.open(pkg, latest);
    const reference = await referenceFor(db, key, index);
    const { data, view, symbolId } = await openSelection(reference, selected, key);
    data.wire.latest = latest;
    let description: string | undefined;
    if (symbolId) {
      const metadata = select({ docs: s.documentation })
        .from(s)
        .where(eq(s.id, symbolId), ...visible);
      const row = await query(view, (connection) => connection.get(metadata));
      description = row?.docs.summary.trim().replace(/\s+/g, " ").slice(0, 200) || undefined;
    }
    return {
      ...data,
      description,
      cache,
      request: crypto.randomUUID(),
      timings: { open: Date.now() - started },
    };
  });

export const getIndex = createServerFn({ method: "GET" })
  .validator(validateRelease)
  .handler(async ({ data: { name, key } }) => {
    const index = await database(name).index(key);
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
    const reference = await referenceFor(database(name), key);
    return query(reference.release.view, (db) =>
      Promise.all(
        ids.map(async (id) => {
          const row = await db.get(select(s).where(eq(s.id, id)));
          if (!row) throw Error("Unknown declaration");
          const { package: pkg, ...declaration } = row;
          return JSON.stringify(declaration);
        }),
      ),
    );
  });
