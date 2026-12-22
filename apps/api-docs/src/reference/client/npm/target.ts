import { exactVersion, fromSegments, selection } from "../../lib/address.ts";
export function npmTarget({ pathname, search }: Pick<URL, "pathname" | "search">) {
  const [, registry, ...parts] = pathname.split("/");
  const id = registry === "npm" ? fromSegments(parts) : undefined;
  const params = new URLSearchParams(search);
  const selected = selection({
    ...Object.fromEntries(params),
    symbol: params.getAll("symbol"),
    condition: params.getAll("condition"),
  });
  return { id: id && exactVersion(id.version) ? id : undefined, selected };
}
