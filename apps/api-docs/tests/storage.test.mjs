import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { ReleaseStore } from "../src/data/storage.ts";

function pack(name) {
  const data = [
    [
      { id: "login", name },
      { id: "Client", name: "Client" },
    ],
    [{ id: "Guild", name: "Guild" }],
    [{}, [], [1, 2, 3], 2],
  ];
  const blocks = data.map((rows) => gzipSync(JSON.stringify(rows)));
  const offsets = [0];
  for (const block of blocks) offsets.push(offsets.at(-1) + block.length);
  return new Uint8Array(Buffer.concat([Buffer.from(JSON.stringify(offsets) + "\n"), ...blocks]));
}

test("SQLite isolates versions and returns only requested IDs", () => {
  const db = new DatabaseSync(":memory:");
  const store = new ReleaseStore({
    exec(sql, ...params) {
      if (!params.length) return db.exec(sql);
      const stmt = db.prepare(sql);
      if (!stmt.columns().length) return { rowsWritten: stmt.run(...params).changes };
      return { one: () => stmt.get(...params), toArray: () => stmt.all(...params) };
    },
  });
  try {
    assert.equal(store.has("v1"), false);
    store.import("v1", pack("old"));
    assert.equal(store.has("v1"), true);
    store.import("v2", pack("login"));
    assert.ok(store.index("v2"));
    assert.equal(store.index("missing"), undefined);
    assert.deepEqual(
      store.declarations("v2", ["login", "absent"]).map((row) => JSON.parse(row)),
      [{ id: "login", name: "login" }],
    );
    assert.equal(JSON.parse(store.declarations("v1", ["login"])[0]).name, "old");
  } finally {
    db.close();
  }
});
