import test from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { inflate, openPack } from "../src/pack.ts";

function fixture(header, body) {
  return Buffer.concat([Buffer.from(JSON.stringify(header) + "\n"), body]);
}
test("only decodes the selected block, including multi-byte names", async () => {
  const first = Buffer.from("invalid gzip");
  const second = gzipSync(JSON.stringify([{ path: ["Client", "π"] }]));
  const index = gzipSync(JSON.stringify(["Client", "π"]));
  const data = Buffer.concat([first, second, index]);
  const pack = openPack(fixture([0, first.length, first.length + second.length, data.length], data));
  assert.deepEqual(await inflate(pack.index), ["Client", "π"]);
  assert.deepEqual(await inflate(pack.block(1)), [{ path: ["Client", "π"] }]);
  await assert.rejects(inflate(pack.block(0)));
  assert.throws(() => pack.block(2), /block/);
});
test("rejects truncated and non-monotonic offsets", () => {
  const body = Buffer.from("abcd");
  assert.throws(() => openPack(new Uint8Array()), /index/);
  for (const offsets of [
    [0, 2, 5],
    [0, 2, 2, 4],
    [1, 2, 4],
    [0, 4],
  ]) {
    assert.throws(() => openPack(fixture(offsets, body)), /index/);
  }
});
