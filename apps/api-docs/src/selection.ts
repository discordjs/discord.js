import { latestPackage } from "./latest.ts";
import { pinnedPackage } from "./catalog.ts";
import { npmTarget } from "@graindoc/reference/client/npm/target";
export function target(href: string) {
  const url = new URL(href, "https://docs.invalid");
  const latest = latestPackage(url.pathname);
  const pkg = latest ?? pinnedPackage(url.pathname);
  if (latest) {
    // npmTarget requires an exact version for parsing. The server resolves
    // this alias independently and sends the actual version in the snapshot.
    url.pathname = "/npm/" + latest.name + "/" + latest.version;
    const path = url.searchParams.getAll("symbol");
    if (path.length === 1 && path[0].includes(".")) {
      url.searchParams.delete("symbol");
      for (const part of path[0].split(".")) url.searchParams.append("symbol", part);
    }
  }
  const { id, selected } = npmTarget(url);
  if (pkg && !selected.entryPoint && pkg.entry !== ".") selected.entryPoint = { path: pkg.entry };
  const server =
    pkg &&
    (!selected.entryPoint || selected.entryPoint.path === pkg.entry) &&
    !selected.entryPoint?.conditions?.length;
  return { id, selected, latest: !!latest, pkg: server ? pkg : undefined };
}
