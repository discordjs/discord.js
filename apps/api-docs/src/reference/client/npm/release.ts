import { createFragmentCrawler } from "@graindoc/crawler";
import type { EntryPoint, PackageId } from "@graindoc/model";
import type { Details, Release } from "../../lib/types.ts";
import { generate } from "./worker.ts";

export type PageData = { details: Details; release?: Release; message?: string };
async function load(key: string, id: PackageId, point?: EntryPoint): Promise<PageData> {
  const { meta, graph, details, chunks, message } = await generate({ key, id, point });
  if (!meta || !chunks) return { details, message };
  const path = "packages/0000000000000000-0.json";
  const manifest = { fragment_version: 1, format_version: 1, packages: [{ id, meta: path }] };
  const crawler = createFragmentCrawler(manifest, async (file) =>
    file === path ? meta : chunks[meta.chunks.indexOf(file)],
  );
  const view = await crawler.openPackage(id);
  if (!view) throw Error("No declarations available.");
  return { details, release: { view, id, graph } };
}

// Allow a host that already has the current release to serve hover cards
// and type expansion without starting a second compiler.
let active: PageData | undefined;
export function provideRelease(data:PageData) {
  active=data;
  return ()=>{ if(active===data) active=undefined; };
}

// Share in-flight work across React retries, previews and route changes.
const cache = new Map<string, Promise<PageData>>();
export function npmPage(id: PackageId, point?: EntryPoint) {
  const current=active?.release;
  if(current && current.id.name===id.name && current.id.version===id.version &&
    (!point || current.view.entryPoints().some(p=>p.path===point.path))) return Promise.resolve(active!);
  const key = JSON.stringify([id.name, id.version, point?.path ?? ".", point?.conditions ?? []]);
  let page = cache.get(key);
  if (!page) {
    page = load(key, id, point).catch((error) => ({
      details: {},
      message: error instanceof Error ? error.message : "Could not open package.",
    }));
    if (cache.size >= 4) cache.delete(cache.keys().next().value!);
  }
  cache.delete(key);
  cache.set(key, page);
  return page;
}
export async function openRelease(id: PackageId, point?: EntryPoint) {
  const { release, message } = await npmPage(id, point);
  if (!release) throw Error(message);
  return release;
}
