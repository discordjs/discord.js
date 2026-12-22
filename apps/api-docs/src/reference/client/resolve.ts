import { address, exactVersion, fromSegments, packageHref } from "../lib/address.ts";
import { releaseFor } from "../lib/release-resolution.ts";
import { specifier } from "../lib/search.ts";

// Resolve old /open links and npm tags without a redirect service.
export async function resolveLocation({ pathname, searchParams: params }: URL) {
  if (["/", "/history", "/bookmarks"].includes(pathname)) return;
  const open = pathname === "/open";
  if (open ? (params.get("registry") ?? "npm") !== "npm" : !pathname.startsWith("/npm/")) return "/";
  const name = params.get("package") ?? "";
  const requested = open
    ? params.has("version")
      ? address(name, params.get("version"))
      : specifier(name)
    : fromSegments(pathname.split("/").slice(2));
  if (!requested) return "/?invalid=1";
  if (!open && exactVersion(requested.version)) return;
  try {
    const id = await releaseFor(requested);
    const query = new URLSearchParams(params);
    for (const key of ["registry", "package", "version"]) query.delete(key);
    return packageHref(id) + (query.size ? "?" + query : "");
  } catch {
    return "/?invalid=1&q=" + encodeURIComponent(requested.name);
  }
}
