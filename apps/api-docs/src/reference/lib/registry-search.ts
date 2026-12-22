import { address, normalizePyPI, type Registry } from "./address.ts";
import { pageSize, searchRegistry } from "./search.ts";
import type { PackageItem } from "./types.ts";

export const registryHeaders = {
  "User-Agent": "Graindoc/0.1 (local package API documentation explorer)",
};
type Page = { items: PackageItem[]; total: number; received: number };

// The Simple Index supplies names only. Share one refresh across concurrent
// searches and resolve a version when the reader opens a distribution.
let index: { until: number; names: Promise<string[]> } | undefined;
async function loadNames() {
  const res = await fetch("https://pypi.org/simple/", {
    headers: { Accept: "application/vnd.pypi.simple.v1+json" },
    cache: "no-store",
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error("PyPI index unavailable");
  const { projects }: { projects: { name: string }[] } = await res.json();
  return projects.map((p) => normalizePyPI(p.name)).sort();
}
function names() {
  if (!index || index.until < Date.now()) {
    index = {
      until: Date.now() + 3600000,
      names: loadNames().catch((error) => {
        index = undefined;
        throw error;
      }),
    };
  }
  return index.names;
}

// The normalized index is sorted once per refresh. Find the matching range
// without walking the full project list on every keystroke.
function lowerBound(names: string[], key: string) {
  let lo = 0;
  let hi = names.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (names[mid] < key) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function pythonPage(names: string[], text: string, from: number): Page {
  const query = normalizePyPI(text);
  const start = lowerBound(names, query);
  const end = lowerBound(names, query + "\uffff");
  const total = end - start;
  const items = names
    .slice(start + from, Math.min(end, start + from + pageSize))
    .flatMap((name) => {
      const id = address(name, "latest", "pypi");
      return id ? [{ ...id, description: "Python package on PyPI" }] : [];
    });
  return { items, received: items.length, total };
}

export async function searchPackages(
  registry: Registry,
  text: string,
  from: number,
): Promise<Page> {
  if (registry === "npm") return searchRegistry(text, from);
  if (registry === "pypi") return pythonPage(await names(), text, from);
  const query = new URLSearchParams({
    q: text,
    page: String(1 + Math.floor(from / pageSize)),
    per_page: String(pageSize),
  });
  const response = await fetch("https://crates.io/api/v1/crates?" + query, {
    headers: registryHeaders,
    signal: AbortSignal.timeout(10000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Crates search unavailable");
  const {
    crates,
    meta,
  }: {
    crates: {
      name: string;
      max_stable_version?: string;
      max_version: string;
      description?: string;
    }[];
    meta: { total: number };
  } = await response.json();
  return {
    items: crates.flatMap((crate) => {
      const id = address(
        crate.name,
        crate.max_stable_version ?? crate.max_version,
        "cargo",
      );
      return id
        ? [{ ...id, description: crate.description?.slice(0, 300) ?? "" }]
        : [];
    }),
    received: crates.length,
    total: meta.total,
  };
}
