import { fetchPublished } from "@graindoc/reference/publication";
import { openPack } from "@graindoc/reference/pack";
import type { Reference } from "@graindoc/reference/release";
import { packUrl } from "./catalog";

// One active browser pack. Never store request data in the Worker isolate.
export const local: { current?: { name: string; reference: Reference } } = {};
let pending: { key: string; promise: Promise<ReturnType<typeof openPack>> } | undefined;
export function downloadPack(name: string, key: string, publishing = false) {
  if (typeof window === "undefined") throw Error("Missing server declaration block");
  if (pending?.key === key) return pending.promise;
  const promise = fetchPublished(packUrl(name, key), publishing).then(async (response) => {
    if (!response.ok) throw Error("Package download unavailable");
    return openPack(new Uint8Array(await response.arrayBuffer()));
  });
  pending = { key, promise };
  promise.catch(() => {
    if (pending?.promise === promise) pending = undefined;
  });
  return promise;
}
