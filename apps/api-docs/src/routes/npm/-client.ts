import { eq, Package, select } from "@graindoc/aql";
import { query } from "../../reference/aql";
import { declarationBatches } from "./-requests";
import { getDeclarations, getIndex } from "./-functions";
import { withDeclarations } from "../../reference/selection";
import { inflate } from "@graindoc/reference/pack";
import { hydrateReference, prepareIndex, type Reference, type Snapshot } from "@graindoc/reference/release";
import { decorate } from "../../members/decorate";

async function open(wire: Snapshot) {
  const { name, key, version } = wire;
  if (!version) throw Error("Missing package version");
  const response =
    key.startsWith("/pinned/") && !import.meta.env.DEV
      ? await fetch(key.replace(/\.pack$/, ".index"))
      : await getIndex({ data: { name, key } });
  if (!response.ok) throw Error("Missing package index");
  const index = await prepareIndex(await inflate(new Uint8Array(await response.arrayBuffer())));
  const pkg = await query(index.release.view, (db) =>
    db.get(select(Package).where(eq(Package.name, name), eq(Package.version, version))),
  );
  if (!pkg) throw Error("Unexpected package version");
  const ref = withDeclarations(index, async (ids) => {
    const requests = declarationBatches(ids).map((batch) =>
      getDeclarations({ data: { name, key, ids: batch } }),
    );
    return (await Promise.all(requests)).flat();
  });
  if (wire.latest) ref.latestUntil = Date.now() + 300_000;
  return ref;
}

// Keep the current and previous release available for version switches.
const recent = new Map<string, { key: string; pending: Promise<Reference> }>();
export function referenceFor(wire: Snapshot) {
  if (typeof window === "undefined")
    return hydrateReference(
      wire,
      () => {
        throw Error("Missing server reference");
      },
      decorate,
    );
  // An exact link can reuse latest at that version. A new integrity key always wins.
  const id = wire.name + "@" + wire.version;
  const existing = recent.get(id);
  recent.delete(id);
  if (existing && (existing.key === wire.key || wire.key.startsWith("/pinned/"))) {
    recent.set(id, existing);
    return existing.pending;
  }
  if (recent.size >= 2) recent.delete(recent.keys().next().value!);
  const pending = open(wire);
  recent.set(id, { key: wire.key, pending });
  pending.catch(() => {
    if (recent.get(id)?.pending === pending) recent.delete(id);
  });
  return pending;
}
