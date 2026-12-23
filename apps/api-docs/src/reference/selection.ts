import { parseSymbolChunk, type Symbol } from "@graindoc/model";
import { stableReference, type Reference } from "@graindoc/reference/release";
import { decorate } from "../members/decorate.ts";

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
