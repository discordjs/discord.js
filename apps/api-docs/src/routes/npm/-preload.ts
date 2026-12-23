import { pinnedAsset } from "@graindoc/reference/paths";
import type { Reference, Snapshot } from "@graindoc/reference/release";
import { Declaration, select } from "@graindoc/aql";
import { query, selection } from "../../reference/aql";
import { site } from "../../catalog";
import { getPage } from "./-functions";
import { referenceFor } from "./-browser";

type PageData = Awaited<ReturnType<typeof getPage>>["data"];
export type Loaded = { href: string; data?: PageData; reference?: Reference };

// Browser-only. Latest can satisfy an exact link until the next version switch.
let current: Reference | undefined;

function localPage(href: string): Promise<Loaded> | undefined {
  const { pkg, id, latest } = site.target(href);
  if (!id || !pkg) return Promise.resolve({ href });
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
  if (selected.path.length) {
    const { routes, declarations, key } = selection(selected);
    const signature = select({ signature: Declaration.signature }).from(declarations);
    await query(reference.release.view, (db) => db.get(routes.innerJoin(signature, key)));
  }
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
