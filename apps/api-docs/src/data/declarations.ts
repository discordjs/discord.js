import DataLoader from "dataloader";
import { parseSymbolChunk, type Symbol } from "@graindoc/model";
import { stableReference, type Reference } from "@graindoc/reference/release";
import { decorate } from "../reference/client-notes.ts";

const batchSize = 256;

export function withDeclarations(index: Reference, lookup: (ids: string[]) => Promise<string[]>) {
  // stableReference owns the promises used by React. DataLoader only groups reads.
  const loader = new DataLoader<string, Symbol>(
    async (ids) => {
      const bodies = await lookup([...ids]);
      const rows = parseSymbolChunk(bodies.map((body) => JSON.parse(body)));
      const byId = new Map(rows.map((row) => [row.id, row]));
      return ids.map((id) => {
        const row = byId.get(id);
        if (!row) return Error("Unknown declaration");
        decorate(index.release.id, row);
        return row;
      });
    },
    { maxBatchSize: batchSize, cache: false, batchScheduleFn: (run) => queueMicrotask(run) },
  );
  return stableReference(index, (id) => loader.load(id));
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
