import { packageFor } from "./queries";
import { inflate } from "@graindoc/reference/pack";
import {
  bindBlocks,
  hydrateReference,
  prepareIndex,
  type Reference,
  type Snapshot,
} from "@graindoc/reference/release";
import { decorate } from "../members/decorate";

export function partUrl({ name, key }: Snapshot, part: "index" | number) {
  if (part === "index" && key.startsWith("/pinned/")) return key.replace(/\.pack$/, ".index");
  return "/packs/" + encodeURIComponent(name) + "?v=" + encodeURIComponent(key) + "&part=" + part;
}

async function read(wire: Snapshot, part: "index" | number) {
  const response = await fetch(partUrl(wire, part));
  if (!response.ok) throw Error("Missing reference data for " + wire.name);
  return inflate(new Uint8Array(await response.arrayBuffer()));
}

async function open(wire: Snapshot) {
  const index = await prepareIndex(await read(wire, "index"));
  if (!wire.version || !(await packageFor(index.release.view, wire.name, wire.version)))
    throw Error("Unexpected package version");
  const ref = bindBlocks(index, (i) => read(wire, i), decorate);
  if (wire.latest) ref.latestUntil = Date.now() + 300_000;
  return ref;
}

// Keep the current and previous release available for version switches.
const recent = new Map<string, { key: string; pending: Promise<Reference> }>();
export function referenceFor(wire: Snapshot) {
  if (typeof window === "undefined" || wire.fallback)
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
