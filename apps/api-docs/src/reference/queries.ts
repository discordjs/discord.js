import { eq, ne, Package, select, symbols as s, Visibility } from "@graindoc/aql";
import type { FragmentPackage } from "@graindoc/crawler";
import { connect } from "@graindoc/crawler/aql";

export const visible = [eq(s.visibility, Visibility.Public), ne(s.hidden, true)] as const;

export async function query<T>(
  view: FragmentPackage,
  read: (db: ReturnType<typeof connect>) => Promise<T>,
) {
  const db = connect();
  try {
    db.attach(view);
    return await read(db);
  } finally {
    db.close();
  }
}

export async function descriptionFor(view: FragmentPackage, id: string) {
  const row = await query(view, (db) =>
    db.get(
      select({ docs: s.documentation })
        .from(s)
        .where(eq(s.id, id), ...visible),
    ),
  );
  return row?.docs.summary.trim().replace(/\s+/g, " ").slice(0, 200) || undefined;
}

export function packageFor(view: FragmentPackage, name: string, version: string) {
  const pkg = select(Package).where(eq(Package.name, name), eq(Package.version, version));
  return query(view, (db) => db.get(pkg));
}
