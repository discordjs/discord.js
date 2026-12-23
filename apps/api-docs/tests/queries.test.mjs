import assert from "node:assert/strict";
import test from "node:test";
import { declarationBatches, validateIds } from "../src/routes/npm/-requests.ts";
import { select, symbols as s, eq } from "@graindoc/aql";
import { query, visible } from "../src/reference/aql.ts";
import { withDeclarations } from "../src/reference/selection.ts";

test("metadata reads only the selected public declaration", async () => {
  const reads = [];
  const view = {
    meta: {
      symbols: [
        { id: "Client", visibility: "public" },
        { id: "login", visibility: "public" },
        { id: "private", visibility: "private" },
        { id: "hidden", visibility: "public", hidden: true },
      ],
    },
    async symbol(id) {
      reads.push(id);
      return { id, documentation: { summary: "  Logs the client\n in.  " } };
    },
  };
  const result = await query(view, (db) =>
    db.all(
      select({ docs: s.documentation })
        .from(s)
        .where(...visible, eq(s.id, "login")),
    ),
  );
  assert.equal(result.length, 1);
  const publicIds = await query(view, (db) =>
    db.all(
      select({ id: s.id })
        .from(s)
        .where(...visible),
    ),
  );
  assert.deepEqual(publicIds, [{ id: "Client" }, { id: "login" }]);
  assert.deepEqual(reads, ["login"]);
});

test("AQL batches the selected IDs, reuses rows, and accepts SQLite results in any order", async () => {
  const id = { name: "discord.js", version: "14.28.1" };
  const symbols = ["Client", "Guild", "Unused"].map((name) => ({
    id: name,
    name,
    path: [name],
    kind: "class",
    visibility: "public",
    release: "public",
  }));
  const reads = [];
  const {
    release: { view },
  } = withDeclarations({ release: { id, view: { meta: { id, symbols } } } }, async (ids) => {
    reads.push(ids);
    return symbols
      .filter((row) => ids.includes(row.id))
      .reverse()
      .map((row) =>
        JSON.stringify({
          ...row,
          signature: { text: "" },
          documentation: { summary: row.name, markdown: "" },
        }),
      );
  });
  const rows = await query(view, (db) =>
    Promise.all(["Client", "Guild", "Client"].map((name) => db.get(select(s).where(eq(s.id, name))))),
  );
  assert.deepEqual(
    rows.map((row) => row.id),
    ["Client", "Guild", "Client"],
  );
  assert.equal((await query(view, (db) => db.get(select(s).where(eq(s.id, "Guild"))))).id, "Guild");
  assert.deepEqual(reads, [["Client", "Guild"]]);
});

test("declaration requests split long member lists and reject invalid IDs", () => {
  const release = { name: "discord.js", key: "v1" };
  const ids = Array.from({ length: 521 }, (_, i) => "Client." + i);
  const batches = declarationBatches(ids);
  assert.deepEqual(
    batches.map((batch) => batch.length),
    [256, 256, 9],
  );
  assert.deepEqual(
    batches.flatMap((batch) => validateIds({ ...release, ids: batch }).ids),
    ids,
  );
  for (const invalid of [ids, [], [""], [false]]) {
    assert.throws(() => validateIds({ ...release, ids: invalid }), /Invalid declaration IDs/);
  }
});
