import test from "node:test";
import assert from "node:assert/strict";
import { releaseManifest, revision } from "../src/latest.ts";

test("npm release identity uses integrity before the legacy tarball digest", () => {
  const pkg = { name: "discord.js", version: "1.2.3", dist: { shasum: "00".repeat(20) } };
  assert.equal(revision(releaseManifest(pkg.name, pkg)), "1.2.3@sha1-" + btoa("\0".repeat(20)));
  pkg.dist.integrity = "sha512-" + btoa("a".repeat(64));
  assert.equal(revision(releaseManifest(pkg.name, pkg)), "1.2.3@" + pkg.dist.integrity);
  assert.throws(() => releaseManifest("another", pkg));
  assert.throws(() => releaseManifest(pkg.name, { ...pkg, version: "latest" }));
  assert.throws(() => releaseManifest(pkg.name, { ...pkg, dist: {} }));
});
