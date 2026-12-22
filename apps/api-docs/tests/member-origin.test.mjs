import test from "node:test";
import assert from "node:assert/strict";
import { baseClass, canOverride, methodKey, memberEntries } from "../src/members/member-origin.ts";

test("override detection uses the base class, visibility and method scope", () => {
  const edge = (kind, target) => ({
    kind,
    type: {
      references: [
        { span: [5, 6], reference: { target: "Argument" } },
        { span: [0, 4], reference: { target } },
      ],
    },
  });
  const signature = { heritage: [edge("implements", "Interface"), edge("extends", "Base")] };
  assert.equal(baseClass({ kind: "class", signature }), "Base");
  assert.equal(baseClass({ kind: "interface", signature }), undefined);
  assert.equal(canOverride({ kind: "method", visibility: "private" }), false);
  assert.equal(canOverride({ kind: "property" }), false);
  const key = (text) => methodKey({ name: "get", signature: { text } });
  assert.notEqual(key("public static get()"), key("public get()"));
});
test("merged members keep original destinations without duplicating direct entries", () => {
  const rows = memberEntries({
    owner: { inherited_members: ["a", "b"].map((target) => ({ target: { target } })) },
    entries: [{ symbol: { id: "b", name: "b" } }],
    view: { summary: (id) => ({ name: id }) },
    href: () => "own",
    hrefFor: () => "base",
  });
  assert.deepEqual(
    rows.map((row) => [row.name, row.destination]),
    [
      ["a", "base"],
      ["b", "own"],
    ],
  );
});
