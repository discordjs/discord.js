import { eq, ne, on, select, Export, Declaration, Visibility, Release } from "@graindoc/aql";
import type { Selection } from "@graindoc/reference/lib/types";

export const visible = [
  eq(Declaration.visibility, Visibility.Public),
  ne(Declaration.hidden, true),
] as const;

// A public name resolves to a binding. Its declarations retain their individual IDs.
export function declarationMetadata({ path, entryPoint, id, kind, overload }: Selection) {
  const exports = select({ symbolId: Export.symbolId })
    .from(Export)
    .where(
      eq(Export.entryPoint, entryPoint?.path ?? "."),
      eq(Export.path, path),
      eq(Export.release, Release.Public),
      ...(entryPoint?.conditions?.length ? [eq(Export.conditions, entryPoint.conditions)] : []),
    );
  const declarations = select({ id: Declaration.id, docs: Declaration.documentation })
    .from(Declaration)
    .where(
      ...visible,
      ...(kind ? [eq(Declaration.kind, kind)] : []),
      ...(overload ? [eq(Declaration.overload, overload)] : []),
      ...(id ? [eq(Declaration.id, id)] : []),
    );
  return exports.innerJoin(declarations, on(Export.symbolId, Declaration.symbolId));
}
