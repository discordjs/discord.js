import assert from "node:assert/strict";
import test from "node:test";
import { descriptionFor } from "../src/reference/queries.ts";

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
