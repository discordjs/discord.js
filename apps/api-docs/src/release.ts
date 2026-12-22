import { parseSymbolChunk } from "@graindoc/model";
import { createFragmentCrawler } from "@graindoc/crawler";
import type { PackageId, PackageMeta, SymbolSummary, EntryPoint } from "@graindoc/model";
import { address, exactVersion } from "@graindoc/reference/lib/address";
import type { Details, Release, Selection } from "@graindoc/reference/lib/types";
import { resolveDeclaration } from "@graindoc/reference/lib/declarations";
import { inflate, openPack, type Pack } from "./pack";

export type Snapshot = {
  version?: string;
  name: string;
  key: string;
  latest?: boolean;
  publishing?: boolean;
  fallback?: string;
};
export type Reference = { release: Release; details: Details; latestUntil?: number };
type Summary = [
  string,
  string,
  string,
  string[],
  string | null,
  SymbolSummary["visibility"],
  SymbolSummary["release"],
  boolean,
  number | null,
];
type Metadata = [
  PackageId,
  PackageMeta["exports"],
  Summary[],
  number,
  { entry: string; points: EntryPoint[]; details: Details; dependencies: Record<string, string> },
];

export async function prepareIndex(input: unknown) {
  const [id, exports, rows, size, info] = input as Metadata;
  const symbols = rows.map(([id, name, kind, path, parent, visibility, release, hidden, overload], i) => ({
    id,
    name,
    kind,
    path,
    parent: parent ?? undefined,
    visibility,
    release,
    hidden,
    overload: overload ?? undefined,
    chunk: Math.floor(i / size),
  }));
  const chunks = Array.from(
    { length: Math.ceil(rows.length / size) },
    (_, i) => "chunks/0000000000000000-" + i + ".json",
  );
  const meta = {
    id,
    language: "typescript",
    symbols,
    chunks,
    exports: exports.map((e) => ({ ...e, entry_point: { path: info.entry } })),
    extensions: { registry: { entry_points: info.points } },
  };
  const path = "packages/0000000000000000-0.json";
  const crawler = createFragmentCrawler(
    { fragment_version: 1, format_version: 1, packages: [{ id, meta: path }] },
    async (file) => {
      if (file !== path) throw Error("Unexpected package fragment");
      return meta;
    },
  );
  const view = await crawler.openPackage(id);
  if (!view) throw Error("Could not open package");
  const dependencies = Object.entries(info.dependencies).flatMap(([alias, range]) => {
    const to = address(alias, exactVersion(range) ? range : "latest");
    return to ? [{ from: id, alias, to }] : [];
  });
  return { release: { id, view, graph: { dependencies } }, details: info.details };
}

// Only immutable navigation metadata can be reused across requests. Keep
// decoded chunks and React thenables private to the current render.
export function bindBlocks(index: Reference, load: (i: number) => Promise<unknown>): Reference {
  const { id, view: base } = index.release;
  const chunks = new Map<number, Promise<Map<string, import("@graindoc/model").Symbol>>>();
  async function decodeBlock(i: number) {
    const rows = parseSymbolChunk(await load(i));
    // This release publishes an undocumented Client class. Keep upstream
    // comments authoritative when present.
    for (const row of rows)
      if (
        id.name === "discord.js" &&
        row.kind === "class" &&
        row.name === "Client" &&
        !row.documentation.summary &&
        !row.documentation.markdown
      ) {
        const summary =
          "The main interface to the Discord API. A client manages the connection to Discord, receives gateway events, and provides access to guilds, channels, and users.";
        row.documentation = { summary, markdown: summary };
      }

    return new Map(rows.map((row) => [row.id, row]));
  }
  const read: typeof base.symbol = async (key) => {
    const summary = base.summary(key);
    if (!summary) return;
    const i = summary.chunk;
    let block = chunks.get(i);
    if (!block) {
      block = decodeBlock(i);
      chunks.set(i, block);
      block.catch(() => chunks.delete(i));
    }
    const row = (await block).get(key);
    if (!row) throw Error("Missing declaration in package block");
    return row;
  };
  return stableReference(index, read);
}
export function stableReference(index: Reference, read: Reference["release"]["view"]["symbol"]) {
  const view = { ...index.release.view };
  // React.use needs the same thenable on retries. Mark loader results as
  // fulfilled before starting a view transition so they never suspend again.

  const pending = new Map<string, ReturnType<typeof read>>();
  view.symbol = (key) => {
    const existing = pending.get(key);
    if (existing) return existing;
    const result = read(key);
    pending.set(key, result);
    result.then(
      (value) => {
        Object.assign(result, { status: "fulfilled", value });
      },
      () => pending.delete(key),
    );
    return result;
  };
  return { ...index, release: { ...index.release, view } };
}

// Keep the server's open crawler request-local. Only the immutable pack
// locator crosses the SSR boundary. The browser preloads that pack in parallel.
const opened = new WeakMap<Snapshot, Promise<Reference>>();

export async function snapshot(ref: Reference, selected: Selection, key: string) {
  const reference = Promise.resolve(ref);
  const { release } = await reference;
  const { summary } = resolveDeclaration(release.view, selected);
  if (summary) await release.view.symbol(summary.id);
  const wire: Snapshot = { name: release.id.name, version: release.id.version, key };
  opened.set(wire, reference);
  return { wire, found: !selected.path.length || !!summary };
}

export function hydrateReference(
  wire: Snapshot,
  download: (name: string, key: string, publishing?: boolean) => Promise<Pack>,
) {
  let pending = opened.get(wire);
  if (!pending) {
    const pack = wire.fallback
      ? Promise.resolve(openPack(decode(wire.fallback)))
      : download(wire.name, wire.key, wire.publishing);
    pending = pack.then(async (p) => {
      const ref = bindBlocks(await prepareIndex(await inflate(p.index)), (i) => inflate(p.block(i)));
      if (wire.latest) ref.latestUntil = Date.now() + 300_000;
      return ref;
    });
    opened.set(wire, pending);
  }
  return pending;
}

export function encode(bytes: Uint8Array) {
  let text = "";
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}
function decode(encoded: string) {
  const text = atob(encoded);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return bytes;
}
