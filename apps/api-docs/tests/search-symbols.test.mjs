import assert from "node:assert/strict";
import test from "node:test";
import { searchSymbols } from "../src/search/search-symbols.ts";

function declaration(label, options = {}) {
  const path = label.split(".");
  return { name: path.at(-1), path, visibility: "public", kind: "class", ...options };
}

test("search ranks exact paths, member names, prefixes and substrings in order", () => {
  const symbols = ["BaseClient", "ClientOptions", "Guild.client", "Client"].map((name) =>
    declaration(name),
  );
  assert.deepEqual(
    searchSymbols(symbols, " CLIENT ").map((match) => match.label),
    ["Client", "Guild.client", "ClientOptions", "BaseClient"],
  );
});

test("empty search lists public top-level declarations and excludes type parameters", () => {
  const symbols = [
    declaration("Client"),
    declaration("Client.login"),
    declaration("T", { kind: "type-parameter" }),
    declaration("Secret", { hidden: true }),
    declaration("Internal", { visibility: "private" }),
  ];
  assert.deepEqual(
    searchSymbols(symbols, "").map((match) => match.label),
    ["Client"],
  );
  assert.deepEqual(
    searchSymbols(symbols, "client.login").map((match) => match.label),
    ["Client.login"],
  );
});
