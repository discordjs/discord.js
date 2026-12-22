import { decorate } from "./decorate";
import { prepareAncestry } from "@graindoc/reference/components/type-ancestry";
import { createServerFn } from "@tanstack/react-start";
import { target } from "./selection";
import { hydrateReference, stableReference, type Reference } from "@graindoc/reference/release";
import { openOverview } from "./pin-index";
import { local, downloadPack } from "./local";
import { generate } from "./generate.server";
import { resolveDeclaration } from "@graindoc/reference/lib/declarations";
import type { Selection } from "@graindoc/reference/lib/types";
import { npmPage } from "@graindoc/reference/client/npm/release";
import { catalog, homeReference, pinnedPack, pins } from "./catalog";

async function prepareSymbol(reference: Reference, selected: Selection) {
  const { view } = reference.release;
  const { summary } = resolveDeclaration(view, selected);
  const symbol = summary && (await view.symbol(summary.id));
  if (symbol?.signature.heritage?.length) await prepareAncestry(view, symbol).promise;
}

const extract = createServerFn({ method: "GET" })
  .validator((href: unknown) => {
    if (typeof href !== "string" || href.length > 8192) throw Error("Invalid declaration");
    return href;
  })
  .handler(async ({ data }) => {
    const { pkg, selected, latest } = target(data);
    if (!pkg) throw Error("Unknown release");
    return generate(pkg, selected, latest);
  });
// Retain at most two resolved versions so switching back does not require
// another download or index decode. Floating requests never consult this map.
const recentPins = new Map<string, Reference>();
function remember(key: string, ref: Reference) {
  recentPins.delete(key);
  recentPins.set(key, ref);
  if (recentPins.size > 2) recentPins.delete(recentPins.keys().next().value!);
}

async function resolveReference(href: string) {
  const { id, pkg, selected, latest } = target(href);
  const current = typeof window !== "undefined" ? local.current : undefined;
  // Only reuse a local pack for the same exact release and entry. A floating
  // link must never silently reuse a different pinned version.
  if (
    id &&
    current &&
    current.name === id.name &&
    (latest
      ? (current.reference.latestUntil ?? 0) > Date.now()
      : current.reference.release.id.version === id.version) &&
    !selected.entryPoint?.conditions?.length &&
    (selected.entryPoint?.path ?? ".") === catalog.find((p) => p.name === id.name)?.entry
  ) {
    await prepareSymbol(current.reference, selected);
    return { href, reference: current.reference };
  }
  if (!pkg) {
    if (id && typeof window !== "undefined") {
      const page = await npmPage(id, selected.entryPoint);
      if (page.release) {
        const { view } = page.release;
        const browser = stableReference(
          { release: page.release, details: page.details },
          view.symbol.bind(view),
        );
        await prepareSymbol(browser, selected);
        return { href, browser };
      }
    }
    return { href };
  }
  if (typeof window !== "undefined" && !latest && !import.meta.env.DEV) {
    // The initially hydrated page may already be the exact published pin,
    // including when the user landed on latest and then changed versions.
    if (current) {
      const { name, version } = current.reference.release.id;
      const previous = pins.find((pin) => pin.name === name && pin.version === version);
      if (previous) remember(pinnedPack(previous), current.reference);
    }
    const key = pinnedPack(pkg);
    const reference =
      recentPins.get(key) ??
      (selected.path.length || selected.id
        ? await hydrateReference({ name: pkg.name, key }, downloadPack, decorate)
        : await openOverview(pkg));
    remember(key, reference);
    await prepareSymbol(reference, selected);
    return { href, reference };
  }
  const result = extract({ data: href });
  // Stream slow reads while avoiding React's fallback reveal delay for
  // packages already in memory or at this edge.
  if (typeof window === "undefined") {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const slow = new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), 40);
      });
      const data = await Promise.race([result, slow]);
      return data ? { href, data } : { href, stream: result };
    } finally {
      clearTimeout(timer);
    }
  }
  const data = await result;
  const reference = await hydrateReference(data.wire, downloadPack, decorate);
  await prepareSymbol(reference, selected);
  return { href, data, reference };
}
export type Loaded = Awaited<ReturnType<typeof resolveReference>>;

// Only the browser stages a navigation. Hand its exact promise to the route
// loader, including failures so the route error UI can render without a retry.
let staged: { key: string; result: Promise<Loaded> } | undefined;
function key(href: string) {
  const url = new URL(href, "https://docs.invalid");
  return url.pathname + "?" + url.searchParams;
}
export function stageReference(href: string) {
  const targetHref = href.split(/[?#]/)[0] === "/" ? homeReference : href;
  const next = key(targetHref);
  if (staged?.key === next) return staged.result;
  const result = resolveReference(targetHref);
  staged = { key: next, result };
  return result;
}
export function clearStage() {
  staged = undefined;
}
export function loadReference(href: string) {
  if (typeof window !== "undefined" && staged?.key === key(href)) {
    const { result } = staged;
    clearStage();
    return result;
  }
  return resolveReference(href);
}
