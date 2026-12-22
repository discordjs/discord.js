import assert from "node:assert/strict";
import test from "node:test";
import { layoutSignature } from "../src/reference/signature-layout.ts";

const plain = (text) => ({ text, targets: [] });
function format(source, parts = [plain(source)]) {
  const result = layoutSignature(source, { parts, unpositioned: [] });
  const text = result.parts.map((part) => part.text).join("");
  assert.equal(text.replace(/\s/g, ""), source.replace(/\s/g, ""));
  return { text, parts: result.parts };
}

test("wraps a generic method without separating type links or nested arguments", () => {
  const before = "public emit<Event extends keyof ClientEvents>(event: ";
  const target = { text: "Event", targets: [{ reference: { target: "event" } }] };
  const after = ", ...args: ClientEvents[Event]): boolean;";
  const result = format(before + target.text + after, [plain(before), target, plain(after)]);
  assert.equal(
    result.text,
    "public emit<Event extends keyof ClientEvents>(\n  event: Event,\n  ...args: ClientEvents[Event]\n): boolean;",
  );
  assert.deepEqual(
    result.parts.filter((part) => part.targets.length),
    [target],
  );
});

test("normalizes source indentation, including trailing commas", () => {
  const method =
    "public fetchAuditLogs<Event extends GuildAuditLogsResolvable = AuditLogEvent>(\n    options?: GuildAuditLogsFetchOptions<Event>,\n  ): Promise<GuildAuditLogs<Event extends null ? AuditLogEvent : Event>>;";
  const { text } = format(method);
  assert.match(text, /\n  options\?: GuildAuditLogsFetchOptions<Event>,\n\): Promise<\n  GuildAuditLogs/);
  assert.equal(format(text).text, text);
});

test("respects string literals, nested calls and arrow types", () => {
  const source =
    'public on(event: "ready, (ok)", listener: (name: string, id: ID) => Promise<void>): this;';
  assert.equal(
    format(source).text,
    'public on(\n  event: "ready, (ok)",\n  listener: (name: string, id: ID) => Promise<void>\n): this;',
  );
});

test("keeps short, ambiguous and excessively large declarations intact", () => {
  for (const source of [
    "resolve(): string",
    "type A = " + "X | ".repeat(20) + "`a,b`",
    "f(" + "arg, ".repeat(30),
    "f(" + "arg, ".repeat(4000) + ")",
  ]) {
    assert.equal(format(source).text, source);
  }
});

test("preserves the entire signature if a line break would split a linked fragment", () => {
  const source = "public handle(first: VeryLongEventType, second: AnotherLongEventType): void;";
  const linked = { text: source, targets: [{ reference: { target: "event" } }] };
  assert.deepEqual(format(source, [linked]).parts, [linked]);
});

test("falls back to the original text for unterminated literals and mismatched delimiters", () => {
  const prefix = "type Events = " + "Event | ".repeat(12);
  for (const suffix of ["'unfinished", "Foo<Bar)", "Tuple[Key>"]) {
    assert.equal(format(prefix + suffix).text, prefix + suffix);
  }
});
