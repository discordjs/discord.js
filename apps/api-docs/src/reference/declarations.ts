import { parseSymbolChunk, type Symbol } from "@graindoc/model";
import { stableReference, type Reference, type Snapshot } from "@graindoc/reference/release";
import { decorate } from "./client-notes.ts";

// Only the serialized snapshot crosses the SSR boundary.
export const rendered = new WeakMap<Snapshot, Promise<Reference>>();

// AQL requests visible members together. Send those IDs in one SQLite lookup
// per render pass, keeping the queue and decoded rows private to the request.
export function withDeclarations(index: Reference, lookup: (ids: string[]) => Promise<string[]>) {
  let batch: Map<string, PromiseWithResolvers<Symbol>> | undefined;
  async function flush(requests: Map<string, PromiseWithResolvers<Symbol>>) {
    batch = undefined;
    try {
      const bodies = await lookup([...requests.keys()]);
      const rows = parseSymbolChunk(bodies.map((body) => JSON.parse(body)));
      for (const row of rows) {
        decorate(index.release.id, row);
        requests.get(row.id)?.resolve(row);
        requests.delete(row.id);
      }
      if (requests.size) throw Error("Incomplete declaration lookup");
    } catch (error) {
      for (const request of requests.values()) request.reject(error);
    }
  }
  return stableReference(index, (id) => {
    if (!batch) {
      const requests = (batch = new Map<string, PromiseWithResolvers<Symbol>>());
      queueMicrotask(() => void flush(requests));
    }
    const result = Promise.withResolvers<Symbol>();
    batch.set(id, result);
    return result.promise;
  });
}

const batchSize = 256;

export function declarationBatches(ids: string[]) {
  const batches: string[][] = [];
  for (let offset = 0; offset < ids.length; offset += batchSize)
    batches.push(ids.slice(offset, offset + batchSize));
  return batches;
}

type ReleaseKey = { name: string; key: string };
export function validateRelease(input: ReleaseKey) {
  const { name, key } = input;
  if (
    typeof name !== "string" ||
    !name ||
    name.length > 214 ||
    typeof key !== "string" ||
    !key ||
    key.length > 512
  )
    throw Error("Invalid release");
  return { name, key };
}
export function validateIds(input: ReleaseKey & { ids: string[] }) {
  const release = validateRelease(input);
  const { ids } = input;
  if (
    !Array.isArray(ids) ||
    !ids.length ||
    ids.length > batchSize ||
    ids.some((id) => typeof id !== "string" || !id || id.length > 2048)
  )
    throw Error("Invalid declaration IDs");
  return { ...release, ids: [...new Set(ids)] };
}
