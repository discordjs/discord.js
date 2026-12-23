import { exports as worker, env } from "cloudflare:workers";
import { inflate } from "@graindoc/reference/pack";
import { prepareIndex, type Reference } from "@graindoc/reference/release";
import { pinnedAsset } from "@graindoc/reference/paths";
import { site } from "../../catalog";
import { withDeclarations } from "../../reference/selection";

export function database(name: string) {
  if (!site.catalog.some((pkg) => pkg.name === name)) throw Error("Unknown package");
  return worker.PackageDatabase.getByName(name);
}

// Reuse immutable navigation metadata only. Each request owns its AQL rows.
let recent: { owner: string; key: string; index: Reference } | undefined;
export async function referenceFor(db: ReturnType<typeof database>, key: string, bytes?: ArrayBuffer) {
  const owner = db.id.toString();
  if (recent?.owner !== owner || recent.key !== key) {
    const data = bytes ?? (await db.index(key));
    if (!data) throw Error("Unknown release");
    const index = await prepareIndex(await inflate(new Uint8Array(data)));
    recent = { owner, key, index };
  }
  return withDeclarations(recent.index, (ids) => db.declarations(key, ids));
}

export async function serveOverview(request: Request) {
  const url = new URL(request.url);
  if (import.meta.env.DEV || url.search || !request.headers.get("Accept")?.includes("text/html")) return;
  if (["Authorization", "Cookie", "Range", "X-TSR-ServerFn", "Upgrade"].some((h) => request.headers.has(h)))
    return;
  const pin = site.pinnedPackage(url.pathname);
  if (!pin) return;
  const asset = await env.ASSETS.fetch(new URL(pinnedAsset(pin, __EXTRACTOR__) + ".html", url));
  if (!asset.ok) return;
  const headers = new Headers(asset.headers);
  headers.set("X-Grain-HTML", "STATIC");
  return new Response(asset.body, { headers });
}
