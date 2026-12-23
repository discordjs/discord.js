import assert from "node:assert/strict";
import test from "node:test";
import { select, Declaration as s, eq } from "@graindoc/aql";
import { connect } from "@graindoc/crawler/aql";
import { declarationMetadata, visible } from "../src/data/aql.ts";
import { validateIds, withDeclarations } from "../src/data/declarations.ts";

function connection(view) {
  const db = connect();
  db.attach(view);
  return db;
}

function declaration(id) {
  return {
    id,
    name: id,
    path: [id],
    kind: "class",
    visibility: "public",
    release: "public",
    signature: { text: "" },
    documentation: { summary: id, markdown: "" },
  };
}

function packageView(ids, lookup, version = "14.28.1") {
  const id = { name: "discord.js", version };
  const meta = { id, symbols: ids.map(declaration) };
  return withDeclarations({ release: { id, view: { meta } } }, lookup).release.view;
}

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
  const db = connection(view);
  const result = await db.all(
    select({ docs: s.documentation })
      .from(s)
      .where(...visible, eq(s.id, "login")),
  );
  assert.equal(result.length, 1);
  const publicIds = await db.all(
    select({ id: s.id })
      .from(s)
      .where(...visible),
  );
  assert.deepEqual(publicIds, [{ id: "Client" }, { id: "login" }]);
  assert.deepEqual(reads, ["login"]);
});

test("AQL batches the selected IDs, reuses rows, and accepts SQLite results in any order", async () => {
  const reads = [];
  const view = packageView(["Client", "Guild", "Unused"], async (ids) => {
    reads.push(ids);
    return ids.toReversed().map((id) => JSON.stringify(declaration(id)));
  });
  const db = connection(view);
  const rows = await Promise.all(
    ["Client", "Guild", "Client"].map((name) => db.get(select(s).where(eq(s.id, name)))),
  );
  assert.deepEqual(
    rows.map((row) => row.id),
    ["Client", "Guild", "Client"],
  );
  assert.equal((await db.get(select(s).where(eq(s.id, "Guild")))).id, "Guild");
  assert.deepEqual(reads, [["Client", "Guild"]]);
});

test("declaration requests split long member lists and reject invalid IDs", async () => {
  const release = { name: "discord.js", key: "v1" };
  const ids = Array.from({ length: 521 }, (_, i) => "Client." + i);
  const batches = [];
  const view = packageView(ids, async (batch) => {
    batches.push(batch);
    return batch.map((id) => JSON.stringify(declaration(id)));
  });
  const rows = await Promise.all(ids.map((id) => view.symbol(id)));
  assert.deepEqual(
    rows.map((row) => row.id),
    ids,
  );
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

test("an export alias selects one overload without fetching sibling declarations", async () => {
  const reads = [];
  const symbols = [1, 2].map((overload) => ({
    id: "send-" + overload,
    path: ["send"],
    kind: "function",
    visibility: "public",
    overload,
  }));
  const view = {
    meta: { symbols },
    lookup(path) {
      return path[0] === "post"
        ? symbols.map((symbol) => ({ symbol, release: "public", export: { path } }))
        : [];
    },
    async symbol(id) {
      reads.push(id);
      return { id, documentation: { summary: id } };
    },
  };
  const db = connection(view);
  const lookup = (name) => db.all(declarationMetadata({ path: [name], overload: 2 }));
  assert.deepEqual(await lookup("missing"), []);
  assert.deepEqual(await lookup("post"), [
    { left: { symbolId: "send-1" }, right: { id: "send-2", docs: { summary: "send-2" } } },
  ]);
  assert.deepEqual(reads, ["send-2"]);
});

test("a missing declaration can retry without reloading the other rows", async () => {
  const reads = [];
  const view = packageView(["Client", "Guild"], async (ids) => {
    reads.push(ids);
    return [JSON.stringify(declaration(ids[0]))];
  });
  const client = view.symbol("Client");
  await assert.rejects(view.symbol("Guild"), /Unknown declaration/);
  assert.equal((await client).id, "Client");
  assert.equal((await view.symbol("Guild")).id, "Guild");
  assert.equal(view.symbol("Client"), client);
  assert.deepEqual(reads, [["Client", "Guild"], ["Guild"]]);
});

test("the same symbol ID in two releases reads from separate connections", async () => {
  const read = (version) => {
    const view = packageView(
      ["Client"],
      async () => [
        JSON.stringify({ ...declaration("Client"), documentation: { summary: version, markdown: "" } }),
      ],
      version,
    );
    return connection(view).get(select({ docs: s.documentation }).from(s).where(eq(s.id, "Client")));
  };
  const versions = ["14.27.0", "14.28.1"];
  const rows = await Promise.all(versions.map(read));
  assert.deepEqual(
    rows.map((row) => row.docs.summary),
    versions,
  );
});
