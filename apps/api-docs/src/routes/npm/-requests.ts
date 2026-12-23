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
