import assert from "node:assert/strict";
import test from "node:test";
import { grainHref, resourceUri } from "../src/reference/uri.ts";
import { site } from "../src/catalog.ts";

test("symbol links have stable paths for latest, pinned and scoped packages", () => {
  for (const [href, uri] of [
    ["/npm/discord.js?symbol=Guild.fetchAuditLogs", "/npm/discord.js/latest/Guild/fetchAuditLogs"],
    ["/npm/discord.js/14.28.1?symbol=Client&symbol=login", "/npm/discord.js/14.28.1/Client/login"],
    ["/npm/@discordjs/rest/2.6.3?symbol=REST", "/npm/@discordjs/rest/2.6.3/REST"],
    ["/npm/@discordjs/rest?symbol=REST", "/npm/@discordjs/rest/latest/REST"],
  ]) {
    assert.equal(resourceUri(href), uri);
    assert.deepEqual(site.target(grainHref(uri)), site.target(href));
    assert.equal(resourceUri(uri), uri);
  }
});

test("path segments retain their escaping, qualifiers and fragment", () => {
  const href =
    "/npm/example/1.2.3?symbol=Foo&symbol=a%2Fb&symbol=%23id&overload=2&condition=node&condition=import#members";
  const uri = "/npm/example/1.2.3/Foo/a%2Fb/%23id?overload=2&condition=node&condition=import#members";
  assert.equal(resourceUri(href), uri);
  assert.deepEqual(site.target(grainHref(uri)), site.target(href));
  assert.equal(resourceUri("/bookmarks"), "/bookmarks");
  assert.equal(resourceUri("/npm/discord.js/14.28.1?q=Client"), "/npm/discord.js/14.28.1?q=Client");
});
