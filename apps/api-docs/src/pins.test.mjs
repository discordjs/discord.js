import test from "node:test";
import assert from "node:assert/strict";
import { pins, pinRoute, pinnedAsset } from "./catalog.ts";
import { target } from "./selection.ts";
import { latestPackage } from "./latest.ts";

test("build inputs are unique exact releases and never alias latest", () => {
  const assets = new Set();
  for (const pin of pins) {
    const path = pinRoute(pin);
    assert.equal(latestPackage(path), undefined);
    assert.equal(target(path).pkg, pin);
    assert.equal(target(path).id.version, pin.version);
    const key = pinnedAsset(pin, "digest");
    assert.doesNotMatch(key, /[@%?#]/);
    assets.add(key);
  }
  assert.equal(assets.size, pins.length);
});

test("unversioned and latest stay dynamic and unknown pins remain client-side", () => {
  for (const href of ["/", "/npm/discord.js", "/npm/discord.js/latest"]) {
    assert.equal(target(href).latest, true);
  }
  assert.equal(target("/npm/discord.js/14.20.0").pkg, undefined);
  assert.equal(target("/npm/discord.js/14.27.0?entry=.%2Fother").pkg, undefined);
});
