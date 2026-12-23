import { eq, ne, on, select, Export, Declaration as s, Visibility, Release } from "@graindoc/aql";
import type { Selection } from "@graindoc/reference/lib/types";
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

// A public name resolves to a binding. Its declarations retain their individual IDs.
export function selection({ path, entryPoint, id, kind, overload }: Selection) {
  const routes = select({ symbolId: Export.symbolId })
    .from(Export)
    .where(
      eq(Export.entryPoint, entryPoint?.path ?? "."),
      eq(Export.path, path),
      eq(Export.release, Release.Public),
      ...(entryPoint?.conditions?.length ? [eq(Export.conditions, entryPoint.conditions)] : []),
    );
  const declarations = select(s).where(
    ...visible,
    ...(kind ? [eq(s.kind, kind)] : []),
    ...(overload ? [eq(s.overload, overload)] : []),
    ...(id ? [eq(s.id, id)] : []),
  );
  return { routes, declarations, key: on(Export.symbolId, s.symbolId) };
}
