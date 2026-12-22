import type { EntryPoint, PackageId } from "@graindoc/model";
import type { Query, PackageKey, Selection } from "./types.ts";
export const registries = { npm: "npm", cargo: "Cargo", pypi: "pip" } as const;
export type Registry = keyof typeof registries;
export function registryOf(key: unknown): Registry | undefined {
  if (key === "pip") return "pypi";
  return key === "npm" || key === "cargo" || key === "pypi" ? key : undefined;
}
export function docsRegistry(path: string) {
  return registryOf(path.split("/")[1]);
}
export function normalizePyPI(name: string) {
  return name.toLowerCase().replace(/[-_.]+/g, "-");
}
const pythonVersion =
  /^(?:[0-9]+!)?[0-9]+(?:\.[0-9]+)*(?:(?:a|b|rc)[0-9]+)?(?:\.post[0-9]+)?(?:\.dev[0-9]+)?(?:\+[a-z0-9]+(?:\.[a-z0-9]+)*)?$/i;
const npmName = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/i;
const npmTag = /^[a-z][a-z0-9._-]{0,63}$/i;
const npmVersion =
  /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[a-z0-9-]+(?:\.[a-z0-9-]+)*)?(?:\+[a-z0-9-]+(?:\.[a-z0-9-]+)*)?$/i;

export const exactVersion = (value: unknown, registry = "npm"): value is string =>
  typeof value === "string" &&
  value.length <= 128 &&
  (registry === "pypi" ? pythonVersion : npmVersion).test(value);
export const validEntry = (value: unknown): value is string =>
  value === "." ||
  (typeof value === "string" &&
    value.length <= 256 &&
    value.startsWith("./") &&
    value
      .slice(2)
      .split("/")
      .every((part) => /^[a-z0-9_~-][a-z0-9._~-]*$/i.test(part) && part !== "node_modules"));

export function address(name: unknown, version: unknown, ecosystem: string = "npm"): PackageId | undefined {
  if (typeof name !== "string" || name.length > 214) return;
  if (ecosystem === "cargo" || ecosystem === "pypi") {
    const pattern =
      ecosystem === "cargo" ? /^[a-z][a-z0-9_-]{0,63}$/i : /^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/i;
    if (!pattern.test(name) || !(version === "latest" || exactVersion(version, ecosystem))) return;
    return { ecosystem, name: ecosystem === "pypi" ? normalizePyPI(name) : name, version };
  }
  if (ecosystem !== "npm") return;
  return npmName.test(name) &&
    (exactVersion(version) || (typeof version === "string" && npmTag.test(version)))
    ? { ecosystem: "npm", name, version }
    : undefined;
}

export function fromSegments(parts: string[], registry: string = "npm") {
  if (!parts?.length) return undefined;
  let decoded;
  try {
    decoded = parts.map(decodeURIComponent);
  } catch {
    return undefined;
  }
  if (registry === "npm" && decoded[0].startsWith("@")) {
    return decoded.length === 3 ? address(`${decoded[0]}/${decoded[1]}`, decoded[2]) : undefined;
  }
  return decoded.length === 2 ? address(decoded[0], decoded[1], registry) : undefined;
}

export function packageHref(id: PackageKey, options: Partial<Selection> = {}) {
  const path = [...id.name.split("/"), id.version]
    .map((piece) => encodeURIComponent(piece).replace(/^%40/, "@"))
    .join("/");
  const query = new URLSearchParams();
  if (options.entryPoint && (options.entryPoint.path !== "." || options.entryPoint.conditions?.length)) {
    query.set("entry", options.entryPoint.path);
    for (const condition of options.entryPoint.conditions ?? []) query.append("condition", condition);
  }
  for (const piece of options.path ?? []) query.append("symbol", piece);
  if (options.id) query.set("id", options.id);
  if (options.kind) query.set("kind", options.kind);
  if (options.overload) query.set("overload", String(options.overload));
  if (options.search) query.set("q", options.search);
  if (options.page && options.page > 1) query.set("page", String(options.page));
  const registry = registryOf(id.ecosystem) ?? "npm";
  if (!exactVersion(id.version, registry)) {
    query.set("registry", registry);
    query.set("package", id.name);
    query.set("version", id.version);
    return `/open?${query}`;
  }
  return `/${registry}/${path}${query.size ? `?${query}` : ""}`;
}

export function selection(query: Query) {
  const list = (value: Query[string]) => (Array.isArray(value) ? value : value ? [value] : []);
  const conditions = [
    ...new Set(list(query.condition).filter((value) => /^[a-z0-9_.-]{1,64}$/i.test(value))),
  ].sort();
  const entryPoint: EntryPoint | undefined = validEntry(query.entry)
    ? { path: query.entry, conditions }
    : undefined;
  const path = list(query.symbol)
    .slice(0, 32)
    .filter((piece) => piece.length <= 256);
  const page =
    typeof query.page === "string" && /^\d{1,5}$/.test(query.page) ? Math.max(1, Number(query.page)) : 1;
  return {
    entryPoint,
    path,
    page,
    search: typeof query.q === "string" ? query.q.trim().slice(0, 96) : "",
    id: typeof query.id === "string" && query.id.length <= 1024 ? query.id : undefined,
    kind: typeof query.kind === "string" ? query.kind : undefined,
    overload:
      typeof query.overload === "string" && /^\d{1,6}$/.test(query.overload)
        ? Number(query.overload)
        : undefined,
  };
}
