import assert from "node:assert/strict";
import test from "node:test";
import { descriptionFor, packageFor } from "../src/reference/queries.ts";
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
  for (const id of ["missing", "hidden", "private"])
    assert.equal(await descriptionFor(view, id), undefined);
  assert.equal(await descriptionFor(view, "login"), "Logs the client in.");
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
  assert.equal((await packageFor(view, id.name, id.version)).version, id.version);
  assert.equal(await packageFor(view, id.name, "14.27.0"), undefined);
  assert.deepEqual(reads, []);
  assert.deepEqual(
    await Promise.all(["Client", "Guild", "Client"].map((name) => descriptionFor(view, name))),
    ["Client", "Guild", "Client"],
  );
  assert.equal(await descriptionFor(view, "Guild"), "Guild");
  assert.deepEqual(reads, [["Client", "Guild"]]);
});
