import { decorate } from "../members/decorate";
import { prepareAncestry } from "@graindoc/reference/components/type-ancestry";
import { createServerFn } from "@tanstack/react-start";
import { target } from "./selection";
import { hydrateReference, stableReference, type Reference } from "@graindoc/reference/release";
import { openPin } from "./pin-index";
import { activeReference, downloadPack } from "./local";
import { generate } from "./generate.server";
import { resolveDeclaration } from "@graindoc/reference/lib/declarations";
import type { Selection } from "@graindoc/reference/lib/types";
import { npmPage } from "@graindoc/reference/client/npm/release";
import { homeReference } from "../catalog";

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

export type ServerResult = Awaited<ReturnType<typeof extract>>;
export type Loaded = { href: string } & (
  | { source: "server"; data: ServerResult }
  | { source: "stream"; stream: Promise<ServerResult> }
  | { source: "local"; reference: Reference; data?: ServerResult }
  | { source: "dependency"; reference: Reference }
  | { source: "client" }
);

// Let fast cache hits render directly. Slower requests stream the same
// promise through Suspense, without starting a second extraction.
async function renderOnServer(href: string): Promise<Loaded> {
  const result = extract({ data: href });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const deadline = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), 40);
    });
    const data = await Promise.race([result, deadline]);
    return data ? { href, source: "server", data } : { href, source: "stream", stream: result };
  } finally {
    clearTimeout(timer);
  }
}

async function openDependency(href: string, { id, selected }: ReturnType<typeof target>): Promise<Loaded> {
  if (!id) return { href, source: "client" };
  const { release, details } = await npmPage(id, selected.entryPoint);
  if (!release) return { href, source: "client" };
  const browser = stableReference({ release, details }, release.view.symbol.bind(release.view));
  await prepareSymbol(browser, selected);
  return { href, source: "dependency", reference: browser };
}

async function resolveReference(href: string): Promise<Loaded> {
  const route = target(href);
  const { pkg, selected, latest } = route;
  if (typeof window === "undefined") return pkg ? renderOnServer(href) : { href, source: "client" };

  const active = activeReference(route);
  if (active) {
    await prepareSymbol(active, selected);
    return { href, source: "local", reference: active };
  }
  if (!pkg) return openDependency(href, route);
  if (!latest && !import.meta.env.DEV) {
    const reference = await openPin(pkg, selected);
    await prepareSymbol(reference, selected);
    return { href, source: "local", reference };
  }

  const data = await extract({ data: href });
  const reference = await hydrateReference(data.wire, downloadPack, decorate);
  await prepareSymbol(reference, selected);
  return { href, source: "local", data, reference };
}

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
