import { latestPackage } from "./latest.ts";
import { pinnedPackage, pinnedAsset } from "./catalog.ts";

// Cache only canonical, anonymous document requests. Other Start endpoints,
// variants and personalized requests must reach the original handler.
function pageKey(request: Request, build: string) {
  if (request.method !== "GET" || !request.headers.get("Accept")?.includes("text/html")) return;
  if (["Authorization", "Cookie", "Range", "X-TSR-ServerFn", "Upgrade"].some((h) => request.headers.has(h)))
    return;
  const url = new URL(request.url);
  if (url.pathname === "/" && !url.search) return new Request(new URL("/_html/" + build + "/", url.origin));
  const pkg = latestPackage(url.pathname) ?? pinnedPackage(url.pathname);
  if (!pkg || url.search.length > 900) return;
  const canonical = new URLSearchParams();
  if (pkg.entry !== "." && url.searchParams.has("entry")) canonical.set("entry", pkg.entry);
  const parts = url.searchParams.getAll("symbol");
  if (parts.length > 32) return;
  for (const part of parts) {
    if (!part || part.length > 256) return;
    canonical.append("symbol", part);
  }
  if (pkg.kind && parts.length === 1 && parts[0] === pkg.path && url.searchParams.has("kind"))
    canonical.set("kind", pkg.kind);
  if (url.search !== (canonical.size ? "?" + canonical : "")) return;
  return new Request(new URL("/_html/" + build + url.pathname + url.search, url.origin));
}

function deliver(response: Response, state: string) {
  const headers = new Headers(response.headers);
  headers.delete("Age");
  headers.set("Cache-Control", "private, no-store");
  headers.set("X-Grain-HTML", state);
  headers.append("Server-Timing", 'html;desc="' + state + '"');
  return new Response(response.body, { headers, status: response.status });
}

type Store = Pick<Cache, "match" | "put">;
type Latest = { current: () => string | undefined; check: (name: string) => Promise<string> };
const refreshing = new Set<string>();
const immutableTtl = "public, max-age=31536000";
const pointerTtl = "public, max-age=86400";
const revalidateAfter = 300_000;

function documentKey(key: Request, revision: string) {
  const url = new URL(key.url);
  url.searchParams.set("_release", revision);
  return new Request(url);
}

function pointTo(cache: Store, key: Request, revision: string) {
  return cache.put(
    key,
    new Response("1", {
      headers: {
        "Cache-Control": pointerTtl,
        "X-Grain-Revision": revision,
        "X-Grain-Checked": String(Date.now()),
      },
    }),
  );
}

function cacheable(result: Response) {
  return (
    result.status === 200 &&
    result.headers.get("Content-Type")?.startsWith("text/html") &&
    result.headers.has("X-Grain-Source") &&
    !result.headers.has("Set-Cookie") &&
    !result.headers.has("Vary") &&
    !result.headers.has("Content-Security-Policy")
  );
}

// Publish the pointer last. A failed render, partial stream or failed write
// must never displace a readable page.
async function persist(
  cache: Store,
  key: Request,
  copy: Response,
  completed?: () => string | undefined | Promise<string | undefined>,
  latest?: Latest,
) {
  const headers = new Headers(copy.headers);
  headers.delete("Server-Timing");
  headers.set("Cache-Control", immutableTtl);
  const streamed = headers.get("X-Grain-Source") === "STREAM";
  const html = await copy.text();
  if (
    !html.includes("data-render=") ||
    !html.includes("</html>") ||
    html.includes("$RX(") ||
    html.includes("<!--$!-->")
  )
    return;
  if (streamed || completed) {
    const source = await completed?.();
    if (!source) return;
    headers.set("X-Grain-Source", source);
  }
  if (!latest) return cache.put(key, new Response(html, { headers }));
  const revision = latest.current();
  if (!revision) return;
  headers.set("X-Grain-Revision", revision);
  await cache.put(documentKey(key, revision), new Response(html, { headers }));
  await pointTo(cache, key, revision);
}

export async function serveHtml(
  request: Request,
  build: string,
  render: (req: Request) => Promise<Response>,
  open: () => Promise<Store>,
  wait: (p: Promise<unknown>) => void,
  completed?: () => string | undefined | Promise<string | undefined>,
  latest?: Latest,
  asset?: (url: URL) => Promise<Response>,
) {
  const key = pageKey(request, build);
  if (!key) return render(request);
  // Static assets ignore query strings. Resolve only the exact overview URL
  // here so symbol and entry queries still reach the reference renderer.
  const url = new URL(request.url);
  const pin = !url.search && pinnedPackage(url.pathname);
  if (pin && asset) {
    const response = await asset(new URL(pinnedAsset(pin) + ".html", url)).catch(() => undefined);
    if (response?.ok) {
      const result = deliver(response, "STATIC");
      result.headers.set("X-Grain-Source", "STATIC");
      return result;
    }
  }
  const cache = await open().catch(() => undefined);
  if (!cache) return render(request);
  const pkg = latestPackage(new URL(request.url).pathname);
  const alias = pkg ? latest : undefined;
  const cached = await cache.match(key).catch(() => undefined);
  const revision = alias && cached?.headers.get("X-Grain-Revision");
  const hit = revision
    ? await cache.match(documentKey(key, revision)).catch(() => undefined)
    : alias
      ? undefined
      : cached;
  const document = (signal?: AbortSignal) =>
    render(new Request(request.url, { headers: { Accept: "text/html" }, signal }));
  if (hit) {
    if (
      !revision ||
      !alias ||
      !pkg ||
      Date.now() - Number(cached?.headers.get("X-Grain-Checked")) < revalidateAfter
    )
      return deliver(hit, "HIT");
    // Deduplicate within this isolate without sharing request-bound I/O.
    if (!refreshing.has(key.url)) {
      refreshing.add(key.url);
      wait(
        (async () => {
          if ((await alias.check(pkg.name)) === revision) return pointTo(cache, key, revision);
          const next = await document();
          if (cacheable(next)) await persist(cache, key, next, completed, alias);
          else await next.body?.cancel();
        })()
          .catch(() => console.warn("Revalidation failed", pkg.name))
          .finally(() => refreshing.delete(key.url)),
      );
    }
    return deliver(hit, "STALE");
  }
  const result = await document(request.signal);
  if (!cacheable(result)) return result;
  wait(
    persist(cache, key, result.clone(), completed, alias).catch(() =>
      console.warn("HTML cache write failed"),
    ),
  );
  return deliver(result, "MISS");
}
