import type { EntryPoint } from "@graindoc/model";
import { validEntry } from "../../lib/address.ts";

export interface Manifest {
  name: string;
  version: string;
  types?: string;
  typings?: string;
  main?: string;
  exports?: unknown;
  dist: { tarball: string; integrity?: string; shasum?: string };
  description?: string;
  homepage?: string;
  license?: string;
  repository?: { url?: string } | string;
  dependencies?: Record<string, string>;
}

export function entries(pkg: Manifest, files: Record<string, string>) {
  const result = new Map<string, { point: EntryPoint; file: string }>();
  function add(path: string, target: unknown, conditions: string[] = []) {
    if (typeof target !== "string" || !validEntry(path)) return;
    const base = target
      .replace(/^\.\//, "")
      .replace(/\.(mjs|cjs|js)$/, (_, suffix: string) =>
        suffix === "js" ? ".d.ts" : ".d." + suffix[0] + "ts",
      );
    const file = [base, base + ".d.ts", base + "/index.d.ts", base.replace(/\.d\.[mc]ts$/, ".d.ts")].find(
      (f) => Object.hasOwn(files, f),
    );
    if (!file) return;
    const point = conditions.length ? { path, conditions: [...conditions].sort() } : { path };
    const key = JSON.stringify(point);
    if (!result.has(key)) result.set(key, { point, file });
  }
  function inspect(path: string, target: unknown, conditions: string[] = []) {
    if (typeof target === "string") {
      if (path.includes("*") && target.includes("*")) {
        const [a, b] = target.replace(/^\.\//, "").replace(/\.js$/, ".d.ts").split("*");
        for (const file of Object.keys(files))
          if (file.startsWith(a) && file.endsWith(b))
            add(path.replace("*", file.slice(a.length, file.length - b.length)), file, conditions);
      } else add(path, target, conditions);
    } else if (Array.isArray(target)) {
      for (const value of target) inspect(path, value, conditions);
    } else if (target && typeof target === "object") {
      const record = target as Record<string, unknown>;
      if (Object.hasOwn(record, "types")) inspect(path, record.types, conditions);
      for (const [key, value] of Object.entries(record)) {
        if (key === "types") continue;
        if (key.startsWith(".")) inspect(key, value);
        else if (key === "default") inspect(path, value, conditions);
        else if (/^[a-z0-9_.-]{1,64}$/i.test(key)) inspect(path, value, [...conditions, key]);
      }
    }
  }
  add(".", pkg.types ?? pkg.typings);
  inspect(".", pkg.exports);
  add(".", pkg.main);
  add(".", "index.d.ts");
  if (!pkg.exports)
    for (const file of Object.keys(files)) {
      const path = file.replace(/\.d\.[mc]?ts$/, "").replace(/\/index$/, "");
      if (path !== "index") add("./" + path, file);
    }
  return [...result.values()];
}

export function choose(list: ReturnType<typeof entries>, point?: EntryPoint) {
  const path = point?.path ?? ".";
  const candidates = list.filter((x) => x.point.path === path);
  const match = candidates.find(
    (x) => (x.point.conditions ?? []).join() === [...(point?.conditions ?? [])].sort().join(),
  );
  return (
    match ?? (!point?.conditions?.length ? (candidates[0] ?? (!point ? list[0] : undefined)) : undefined)
  );
}
