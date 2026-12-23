import { pinnedAsset } from "@graindoc/reference/paths";
import { stableReference, type Reference, type Snapshot } from "@graindoc/reference/release";
import { npmPage } from "@graindoc/reference/client/npm/release";
import { resolveDeclaration } from "@graindoc/reference/lib/declarations";
import { prepareAncestry } from "@graindoc/reference/components/type-ancestry";
import { site } from "../../catalog";
import { getPage } from "./-functions";
import { referenceFor } from "./-browser";

type PageData = Awaited<ReturnType<typeof getPage>> & { description?: string };
export type Loaded = { href: string; data?: PageData; reference?: Reference };

// Browser-only. Latest can satisfy an exact link until the next version switch.
let current: Reference | undefined;

async function resolvePage(href: string): Promise<Loaded> {
  const { pkg, id, selected, latest } = site.target(href);
  if (typeof window === "undefined") return { href, data: pkg ? await getPage({ data: href }) : undefined };
  if (!id) return { href };
  let reference: Reference;
  let data: PageData | undefined;
  if (!pkg) {
    const { release, details } = await npmPage(id, selected.entryPoint);
    if (!release) return { href };
    reference = stableReference({ release, details }, release.view.symbol.bind(release.view));
  } else if (
    current?.release.id.name === id.name &&
    (latest ? (current.latestUntil ?? 0) > Date.now() : current.release.id.version === id.version)
  ) {
    reference = current;
  } else {
    if (latest || import.meta.env.DEV) data = await getPage({ data: href });
    const wire: Snapshot = data?.wire ?? {
      name: pkg.name,
      version: pkg.version,
      key: pinnedAsset(pkg, __EXTRACTOR__) + ".pack",
    };
    reference = await referenceFor(wire);
  }

  const { view } = reference.release;
  const { summary } = resolveDeclaration(view, selected);
  const symbol = summary && (await view.symbol(summary.id));
  if (symbol?.signature.heritage?.length) await prepareAncestry(view, symbol).promise;
  return { href, data, reference };
}

export function setCurrent(reference: Reference) {
  current = reference;
  return () => {
    if (current === reference) current = undefined;
  };
}

// Hold the current article and URL together until the next selection is ready.
let staged: { href: string; result: Promise<Loaded> } | undefined;
export function stagePage(url: string) {
  const href = url.split(/[?#]/)[0] === "/" ? site.homeReference : url;
  if (staged?.href !== href) staged = { href, result: resolvePage(href) };
  return staged.result;
}
export function clearStage() {
  staged = undefined;
}
export function loadPage(href: string) {
  if (typeof window === "undefined") return resolvePage(href);
  const result = staged?.href === href ? staged.result : resolvePage(href);
  clearStage();
  return result;
}
