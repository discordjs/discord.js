import { connect } from "@graindoc/crawler/aql";
import assert from "node:assert/strict";
import test from "node:test";
import { searchIndex, searchSymbols } from "../src/components/search-symbols.ts";

function declaration(label, options = {}) {
  const path = label.split(".");
  return { id: label, name: path.at(-1), path, visibility: "public", kind: "class", ...options };
}

test("search ranks exact paths, member names, prefixes and substrings in order", async () => {
  const rows = ["BaseClient", "ClientOptions", "Guild.client", "Client"].map((name) => declaration(name));
  const db = connect();
  db.attach({ meta: { symbols: rows } });
  const symbols = await searchIndex(db);
  assert.deepEqual(
    searchSymbols(symbols, " CLIENT ").map((match) => match.label),
    ["Client", "Guild.client", "ClientOptions", "BaseClient"],
  );
});

test("empty search lists public top-level declarations and excludes type parameters", async () => {
  const rows = [
    declaration("Client"),
    declaration("Client.login", { parent: "Client" }),
    declaration("Secret.login", { parent: "Secret" }),
    declaration("Internal.login", { parent: "Internal" }),
    declaration("T", { kind: "type-parameter" }),
    declaration("Secret", { hidden: true }),
    declaration("Internal", { visibility: "private" }),
  ];
  const view = {
    meta: { symbols: rows },
    symbol() {
      assert.fail("search read a declaration");
    },
  };
  const db = connect();
  db.attach(view);
  const symbols = await searchIndex(db);
  assert.deepEqual(
    searchSymbols(symbols, "").map((match) => match.label),
    ["Client"],
  );
  assert.deepEqual(
    searchSymbols(symbols, "login").map((match) => match.label),
    ["Client.login"],
  );
});
