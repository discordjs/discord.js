import assert from "node:assert/strict";
import test from "node:test";
import { Class, Method, Package, eq, select, symbols, on, desc } from "@graindoc/aql";
import { createDatabase } from "../src/reference/aql.ts";

function fixture() {
  const opened = [],
    read = [],
    listed = [];
  const db = createDatabase({
    packages: ["discord.js", "@discordjs/rest"],
    async releases(name) {
      listed.push(name);
      return (name === "discord.js" ? ["1", "2"] : ["1"]).map((version) => ({
        name,
        version,
        alias: name + "@" + version,
      }));
    },
    async load({ name, version, alias }) {
      opened.push(alias);
      const owner = { name: "Client", id: alias, kind: "class" };
      const method = { name: "login", id: alias + ".login", kind: "method", parent: owner.id };
      return {
        meta: { id: { name, version, ecosystem: "npm" }, symbols: [owner, method], language: "typescript" },
        resolve: () => owner,
        membersOf: () => [method],
        async symbol(id) {
          read.push(id);
          return id === method.id ? method : owner;
        },
      };
    },
  });
  return { db, opened, read, listed };
}

test("start from packages or any symbol collection without opening a release", async () => {
  const { db, opened, read } = fixture();
  assert.equal((await db.all(select(Package))).length, 3);
  assert.deepEqual(opened, []);
  const methods = await db.all(select({ id: Method.id }).from(Method));
  assert.deepEqual(
    methods.map((row) => row.id),
    ["discord.js@1.login", "discord.js@2.login", "@discordjs/rest@1.login"],
  );
  assert.deepEqual(read, []);
  assert.equal((await db.all(select({ name: symbols.name }).from(symbols))).length, 6);
  assert.equal(
    (await db.get(select(Class).where(eq(Class.id, "@discordjs/rest@1")))).package.name,
    "@discordjs/rest",
  );
  assert.deepEqual(read, ["@discordjs/rest@1"]);
});

test("AQL package predicates, ordering, limits and member queries load only matching releases", async () => {
  const { db, opened, read, listed } = fixture();
  const pkg = select(Package).where(eq(Package.name, "discord.js")).orderBy(desc(Package.version)).limit(1);
  const result = await db.get(select(Method).from(pkg.membersOf("Client")));
  assert.equal(result.id, "discord.js@2.login");
  assert.deepEqual(opened, ["discord.js@2"]);
  assert.deepEqual(listed, ["discord.js"]);
  assert.deepEqual(read, ["discord.js@2.login"]);
});

test("join separately scoped collections and batch scoped lookups", async () => {
  const { db, opened } = fixture();
  const current = select(Package).where(eq(Package.alias, "discord.js@2"));
  const other = select(Package).where(eq(Package.name, "@discordjs/rest"));
  const joined = await db.get(
    select(Method).from(current).innerJoin(select(Method).from(other), on(Method.name)),
  );
  assert.equal(joined.left.id, "discord.js@2.login");
  assert.equal(joined.right.id, "@discordjs/rest@1.login");
  assert.deepEqual(opened, ["discord.js@2", "@discordjs/rest@1"]);
  const result = await db.batch(
    ["discord.js@2", "missing"].map((id) =>
      select(symbols).from(current.symbols).where(eq(symbols.id, id)),
    ),
  );
  assert.equal(result[0].id, "discord.js@2");
  assert.equal(result[1], undefined);
});
