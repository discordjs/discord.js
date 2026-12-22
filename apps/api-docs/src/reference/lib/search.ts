import type { PackageItem } from "./types.ts";
import { address, exactVersion, type Registry } from "./address.ts";

export function specifier(text: string, registry: Registry = "npm") {
  const input = registry === "pypi" ? text.trim().replace("==", "@") : text.trim();
  const at = input.lastIndexOf("@");
  return at > 0
    ? address(input.slice(0, at), input.slice(at + 1), registry)
    : address(input, "latest", registry);
}

export const pageSize = 18;
export function searchPage(data: {
  objects: { package?: Partial<PackageItem>; downloads?: { weekly?: number } }[];
  total: number;
}) {
  if (!Array.isArray(data?.objects) || !Number.isSafeInteger(data.total))
    throw new Error("Invalid registry response");
  const items = data.objects.flatMap(({ package: pkg, downloads }) => {
    const id = address(pkg?.name, pkg?.version);
    if (!pkg || !id || !exactVersion(id.version)) return [];
    return [
      {
        name: id.name,
        version: id.version,
        description: typeof pkg.description === "string" ? pkg.description.slice(0, 300) : "",
        weekly: Number.isSafeInteger(downloads?.weekly) ? downloads?.weekly : null,
      },
    ];
  });
  return { items, total: data.total, received: data.objects.length };
}

export async function searchRegistry(text: string, from: number, request = fetch) {
  const query = new URLSearchParams({ text, from: String(from), size: String(pageSize) });
  const response = await request("https://registry.npmjs.org/-/v1/search?" + query, {
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Registry search unavailable");
  return searchPage(await response.json());
}
