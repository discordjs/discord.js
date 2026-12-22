import { test } from "node:test";
import assert from "node:assert/strict";
import { memberSummary, clientNote } from "../src/member-summary.ts";

test("summarizes member prose without markup or parameter tags", () => {
  assert.equal(memberSummary("Returns a {@link Message}. More detail."), "Returns a Message.");
  assert.equal(memberSummary("See [Discord](https://discord.com)\n@param x Input"), "See Discord");
  assert.equal(memberSummary("@private"), "");
  assert.ok(memberSummary("a very long description ".repeat(80)).length <= 155);
});

test("editorial notes are scoped to the exact package release and owner", () => {
  assert.ok(clientNote("discord.js", "14.28.1", ["Client", "emit"]));
  assert.equal(clientNote("discord.js", "14.28.2", ["Client", "emit"]), undefined);
  assert.equal(clientNote("discord.js", "14.28.1", ["Other", "emit"]), undefined);
});
