import { pinnedAsset } from "@graindoc/reference/paths";
import { stableReference, type Reference, type Snapshot } from "@graindoc/reference/release";
import { npmPage } from "@graindoc/reference/client/npm/release";
import { resolveDeclaration } from "@graindoc/reference/lib/declarations";
import { prepareAncestry } from "@graindoc/reference/components/type-ancestry";
import { site } from "../../catalog";
import { getPage } from "./-functions";
import { referenceFor } from "./-browser";

type PageData = Awaited<ReturnType<typeof getPage>>["data"] & { description?: string };
export type Loaded = { href: string; data?: PageData; reference?: Reference };

// Browser-only. Latest can satisfy an exact link until the next version switch.
let current: Reference | undefined;

function localPage(href: string): Promise<Loaded> | undefined {
  const { pkg, id, selected, latest } = site.target(href);
  if (!id) return Promise.resolve({ href });
  if (!pkg) {
    return npmPage(id, selected.entryPoint).then(({ release, details }) => {
      if (!release) return { href };
      const reference = stableReference({ release, details }, release.view.symbol.bind(release.view));
      return prepare(href, reference);
    });
  }
  if (
    current?.release.id.name === id.name &&
    (latest ? (current.latestUntil ?? 0) > Date.now() : current.release.id.version === id.version)
  ) {
    return prepare(href, current);
  }
  if (latest || import.meta.env.DEV) return;
  const wire: Snapshot = {
    name: pkg.name,
    version: pkg.version,
    key: pinnedAsset(pkg, __EXTRACTOR__) + ".pack",
  };
  return referenceFor(wire).then((ref) => prepare(href, ref));
}

async function prepare(href: string, reference: Reference, data?: PageData): Promise<Loaded> {
  const { selected } = site.target(href);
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
  if (staged?.href !== href) {
    const result =
      localPage(href) ??
      getPage({ data: href }).then(async ({ data }) => prepare(href, await referenceFor(data.wire), data));
    staged = { href, result };
  }
  return staged.result;
}
export function clearStage() {
  staged = undefined;
}
export function cachedPage(href: string): Promise<Loaded> | undefined {
  if (typeof window === "undefined") return;
  const result = staged?.href === href ? staged.result : localPage(href);
  clearStage();
  return result;
}
