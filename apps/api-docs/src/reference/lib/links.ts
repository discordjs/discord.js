import type { FragmentExport } from "@graindoc/crawler";
import { exportSource } from "./exports.ts";
import type { Reference, SymbolSummary, PackageId, EntryPoint } from "@graindoc/model";
import type { Dependency, Release, PackageKey } from "./types.ts";
import { lookupPath } from "./declarations.ts";
import { safeSymbolLink } from "@graindoc/model";

import { address, exactVersion, packageHref } from "./address.ts";

export function packageLinks({ id, view, graph }: Release, entryPoint?: EntryPoint) {
  const registry = view.meta?.extensions?.registry as { declarations?: PackageKey } | undefined;
  const provider = registry?.declarations;
  const dependencies = [
    ...new Map(
      (graph.dependencies ?? [])
        .filter(
          (edge) =>
            (samePackage(edge.from, id) ||
              (provider && samePackage(edge.from, { ...id, ...provider }))) &&
            edge.to.ecosystem === id.ecosystem &&
            (exactVersion(edge.to.version, id.ecosystem) || edge.to.version === "latest"),
        )
        .map((edge) => [`${edge.alias}:${edge.to.name}@${edge.to.version}`, edge]),
    ).values(),
  ];

  function hrefFor(reference?: Reference, summary?: SymbolSummary) {
    if (!reference) return undefined;
    const override = safeSymbolLink(reference.link_url);
    if (override) return override;
    const symbol = summary ?? (reference.target ? view.summary(reference.target) : undefined);
    if (symbol) {
      const routes = view.exportsOf(symbol.id);
      const route = routes.find(({ export: item }) => sameEntry(item.entry_point, entryPoint)) ?? routes[0];
      return packageHref(id, {
        ...(route ? { path: route.export.path, entryPoint: route.export.entry_point } : { entryPoint }),
        id: symbol.id,
      });
    }
    const selector = reference.package;
    if (!selector && !reference.url && reference.path?.length) {
      const point = reference.entry_point ?? entryPoint;
      const [local] = lookupPath(view, reference.path, point);
      if (local)
        return packageHref(id, {
          path: local.export.path,
          entryPoint: point,
          kind: reference.kind,
          overload: reference.overload,
        });
    }
    if (selector && (!selector.ecosystem || selector.ecosystem === id.ecosystem)) {
      if (selector.name === "typescript" && safeExternal(reference.url)) return reference.url;
      const versions = new Map(
        dependencies
          .filter((edge) => edge.alias === selector.name || edge.to.name === selector.name)
          .map((edge) => [`${edge.to.name}@${edge.to.version}`, edge.to]),
      );
      const target = exactVersion(selector.version, id.ecosystem)
        ? address(selector.name, selector.version, id.ecosystem)
        : versions.size === 1
          ? versions.values().next().value
          : undefined;
      if (target)
        return packageHref(target, {
          path: reference.path,
          entryPoint: reference.entry_point,
          kind: reference.kind,
          overload: reference.overload,
        });
    }
    return safeExternal(reference.url);
  }
  return { dependencies, hrefFor };
}

export function safeExternal(url: unknown) {
  return typeof url === "string" && /^(https?:\/\/|mailto:)/i.test(url) ? url : undefined;
}

function samePackage(a: PackageId, b: PackageId) {
  return a.ecosystem === b.ecosystem && a.name === b.name && a.version === b.version;
}

function sameEntry(a?: EntryPoint, b?: EntryPoint) {
  return (
    (a?.path ?? ".") === (b?.path ?? ".") &&
    JSON.stringify([...(a?.conditions ?? [])].sort()) === JSON.stringify([...(b?.conditions ?? [])].sort())
  );
}

export function dependencyGroups(roots: FragmentExport[], dependencies: Dependency[]) {
  const sources = new Set<string>();
  for (const item of roots) {
    const source = exportSource(item);
    if (source) sources.add(source.name + "@" + (source.version ?? ""));
  }
  const reexports: Dependency[] = [];
  const other: Dependency[] = [];
  for (const edge of dependencies) {
    const matches = [edge.alias, edge.to.name].some(name =>
      sources.has(name + "@") || sources.has(name + "@" + edge.to.version),
    );
    (matches ? reexports : other).push(edge);
  }
  return { reexports, other };
}
