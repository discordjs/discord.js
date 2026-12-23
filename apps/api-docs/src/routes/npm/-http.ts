import { env } from "cloudflare:workers";
import { createServerOnlyFn } from "@tanstack/react-start";
import { pinnedAsset } from "@graindoc/reference/paths";
import { site } from "../../catalog";

type Metadata = { href: string; latest?: boolean; found?: boolean; description?: string };
export function pageHead({ loaderData }: { loaderData?: Metadata }) {
  const { id, selected } = site.target(loaderData?.href ?? "/");
  const title = [selected.path.join("."), id?.name, "API Reference"].filter(Boolean).join(" · ");
  const description = loaderData?.description;
  return { meta: description ? [{ title }, { name: "description", content: description }] : [{ title }] };
}

export function cacheHeaders({ loaderData: data }: { loaderData?: Metadata }): Record<string, string> {
  if (!data?.found) return { "Cache-Control": "private, no-store" };
  return {
    "Cache-Control": data.latest
      ? "public, max-age=0, s-maxage=300, stale-while-revalidate=300"
      : "public, max-age=0, s-maxage=31536000",
  };
}

export const serveOverview = createServerOnlyFn(async (request: Request) => {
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
});
