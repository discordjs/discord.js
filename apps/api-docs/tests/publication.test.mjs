import assert from "node:assert/strict";
import test from "node:test";
import { fetchPublished, publishPack } from "../src/publication.ts";

test("staged bytes unblock rendering without claiming a durable write", async () => {
  const r2 = Promise.withResolvers();
  const result = publishPack(
    async () => {},
    () => r2.promise,
  );
  assert.equal(await result.available, true);
  r2.reject(Error("offline"));
  assert.equal(await result.durable, false);
});

test("stage errors wait for R2, and complete failure selects the inline fallback", async () => {
  const fail = async () => {
    throw Error("offline");
  };
  assert.equal(await publishPack(fail, async () => {}).available, true);
  assert.equal(await publishPack(fail, fail).available, false);
});

test("retry only a publishing pack missing at another location", async () => {
  for (const [publishing, status, count] of [
    [true, 404, 2],
    [false, 404, 1],
    [true, 500, 1],
  ]) {
    let reads = 0;
    const response = await fetchPublished(
      "pack",
      publishing,
      async () => new Response(null, { status: ++reads === 1 ? status : 200 }),
      async () => {},
    );
    assert.equal(reads, count);
    assert.equal(response.status, count === 1 ? status : 200);
  }
});
