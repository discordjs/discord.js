import { decorate } from "../members/decorate";
import type { Selection } from "@graindoc/reference/lib/types";
import { pins, pinnedAsset, pinnedPack, type Pin } from "../catalog";
import { local, downloadPack } from "./local";
import { inflate, type Pack } from "@graindoc/reference/pack";
import { bindBlocks, hydrateReference, prepareIndex, type Reference } from "@graindoc/reference/release";

// Keep just one speculative index. Never look up a floating tag or preload
// the declarations for an unselected release.
let pending: { url: string; reference: Promise<Reference> } | undefined;
function loadIndex(pkg: Pin, priority: RequestPriority) {
  const url = pinnedAsset(pkg) + ".index";
  if (pending?.url === url) return pending.reference;
  const reference = fetch(url, { priority }).then(async (response) => {
    if (!response.ok) throw Error("Index unavailable");
    const bytes = await response.arrayBuffer();
    const key = pinnedPack(pkg);
    const index = await prepareIndex(await inflate(new Uint8Array(bytes)));
    const { id } = index.release;
    if (id.name !== pkg.name || id.version !== pkg.version) throw Error("Index mismatch");
    let pack: Promise<Pack> | undefined;
    return bindBlocks(
      index,
      async (i) => {
        pack ??= downloadPack(pkg.name, key).catch((error) => {
          pack = undefined;
          throw error;
        });
        return inflate((await pack).block(i));
      },
      decorate,
    );
  });
  pending = { url, reference };
  reference.catch(() => {
    if (pending?.reference === reference) pending = undefined;
  });
  return reference;
}

export function warmSibling(name: string, version?: string) {
  const connection = (
    navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
  ).connection;
  if (!version || connection?.saveData || connection?.effectiveType?.includes("2g")) return;
  const sibling = pins.find((p) => p.name === name && p.version !== version);
  if (sibling) void loadIndex(sibling, "low");
}

export async function openOverview(pkg: Pin) {
  const key = pinnedPack(pkg);
  try {
    return await loadIndex(pkg, "high");
  } catch {
    // An old deployment or an interrupted speculative fetch can still use the full pack.
    return hydrateReference({ name: pkg.name, key }, downloadPack, decorate);
  }
}

// Retain at most two resolved versions so switching back does not require
// another download or index decode. Floating requests never consult this map.
const recentPins = new Map<string, Reference>();
function remember(key: string, ref: Reference) {
  recentPins.delete(key);
  recentPins.set(key, ref);
  if (recentPins.size > 2) recentPins.delete(recentPins.keys().next().value!);
}

function rememberCurrentPin() {
  if (!local.current) return;
  const { reference } = local.current;
  const { name, version } = reference.release.id;
  const pin = pins.find((pin) => pin.name === name && pin.version === version);
  if (pin) remember(pinnedPack(pin), reference);
}

export async function openPin(pkg: Pin, selected: Selection) {
  rememberCurrentPin();
  const key = pinnedPack(pkg);
  const cached = recentPins.get(key);
  if (cached) {
    remember(key, cached);
    return cached;
  }
  const reference =
    selected.path.length || selected.id
      ? await hydrateReference({ name: pkg.name, key }, downloadPack, decorate)
      : await openOverview(pkg);
  remember(key, reference);
  return reference;
}
