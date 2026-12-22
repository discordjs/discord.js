// The final gzip member contains the export graph and symbol summaries.
// Each preceding member contains at most 64 full declarations, including overloads.
export function openPack(bytes: Uint8Array<ArrayBuffer>) {
  const start = bytes.indexOf(10) + 1;
  if (!start) throw Error("Missing package index");
  const offsets: number[] = JSON.parse(new TextDecoder().decode(bytes.subarray(0, start - 1)));
  if (
    !Array.isArray(offsets) ||
    offsets.length < 3 ||
    offsets[0] !== 0 ||
    offsets.at(-1) !== bytes.length - start ||
    offsets.some((v, i) => !Number.isSafeInteger(v) || (i > 0 && v <= offsets[i - 1]))
  )
    throw Error("Invalid package index");
  function block(i: number) {
    if (!Number.isInteger(i) || i < 0 || i >= offsets.length - 2) throw Error("Invalid package block");
    return bytes.subarray(start + offsets[i], start + offsets[i + 1]);
  }
  return { block, index: bytes.subarray(start + offsets[offsets.length - 2]) };
}
export type Pack = ReturnType<typeof openPack>;
export async function inflate(bytes: Uint8Array<ArrayBuffer>) {
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).json();
}
