import test from "node:test";
import assert from "node:assert/strict";
import { serveHtml } from "../src/html-cache.ts";

const url = "https://preview.test/npm/discord.js?symbol=Client";
function harness() {
  const store = new Map();
  const jobs = [];
  let renders = 0;
  const cache = {
    match: async (key) => store.get(key.url)?.clone(),
    put: async (key, resp) => store.set(key.url, resp),
  };
  async function load({
    target = url,
    headers = {},
    version = "a",
    method = "GET",
    response,
    fail = false,
  } = {}) {
    const req = new Request(target, { method, headers: { Accept: "text/html", ...headers } });
    const result = await serveHtml(
      req,
      version,
      async () =>
        new Response(page(++renders), {
          headers: { "Content-Type": "text/html", "X-Grain-Source": "EDGE", ...response },
        }),
      async () => {
        if (fail) throw Error("offline");
        return cache;
      },
      (p) => jobs.push(p),
    );
    await Promise.all(jobs);
    return result;
  }
  return { load, store };
}
test("HTML is scoped to build and declaration and private to the edge", async () => {
  const { load, store } = harness();
  const miss = await load();
  const hit = await load();
  assert.equal(miss.headers.get("X-Grain-HTML"), "MISS");
  assert.equal(hit.headers.get("X-Grain-HTML"), "HIT");
  assert.equal(await miss.text(), await hit.text());
  assert.match(hit.headers.get("Cache-Control"), /no-store/);
  assert.match([...store.values()][0].headers.get("Cache-Control"), /max-age=31536000/);
  assert.equal(await (await load({ version: "b" })).text(), page(2));
  assert.equal(await (await load({ target: url + ".login" })).text(), page(3));
});
test("credentials, variants, unknown selections and personalized responses bypass shared storage", async () => {
  const { load, store } = harness();
  for (const opts of [
    { headers: { Cookie: "session=private" } },
    { headers: { Authorization: "Bearer private" } },
    { headers: { Accept: "application/json" } },
    { method: "POST" },
    { target: url + "&debug=true" },
    { target: url.replace("discord.js", "invalid") },
    { response: { "Set-Cookie": "private=1" } },
    { response: { Vary: "Cookie" } },
    { fail: true },
  ]) {
    assert.equal((await load(opts)).headers.get("X-Grain-HTML"), null);
  }
  assert.equal(store.size, 0);
});
test("supports canonical package, member and entry URLs only", async () => {
  const { load } = harness();
  for (const path of [
    "discord.js/14.28.1",
    "discord.js?symbol=Client&symbol=login",
    "discord-api-types?entry=.%2Fv10&symbol=APIUser",
  ]) {
    const target = "https://preview.test/npm/" + path;
    assert.equal((await load({ target })).headers.get("X-Grain-HTML"), "MISS");
    assert.equal((await load({ target })).headers.get("X-Grain-HTML"), "HIT");
  }
  for (const suffix of ["&symbol=", "&symbol=" + "a".repeat(257), "&symbol=x".repeat(32), "&entry=other"]) {
    assert.equal((await load({ target: url + suffix })).headers.get("X-Grain-HTML"), null);
  }
});
test("cache the homepage separately and bypass query variants", async () => {
  const { load } = harness();
  const home = "https://preview.test/";
  assert.equal((await load({ target: home })).headers.get("X-Grain-HTML"), "MISS");
  assert.equal((await load({ target: home })).headers.get("X-Grain-HTML"), "HIT");
  assert.equal((await load()).headers.get("X-Grain-HTML"), "MISS");
  assert.equal((await load({ target: home + "?debug=1" })).headers.get("X-Grain-HTML"), null);
});
test("the first bytes stream before validation and only finished pages persist", async () => {
  for (const [source, tail, expected] of [
    ["EDGE", '<footer data-render="id"></footer></html>', 1],
    [undefined, '<footer data-render="id"></footer></html>', 0],
    ["EDGE", "</html>", 0],
    ["EDGE", '<footer data-render="id"></footer>', 0],
    ["EDGE", '<footer data-render="id"></footer><script>$RX("failed")</script></html>', 0],
  ]) {
    let finish;
    let completed;
    const jobs = [];
    const writes = [];
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("<html>"));
        finish = () => {
          controller.enqueue(new TextEncoder().encode(tail));
          controller.close();
        };
      },
    });
    const result = await serveHtml(
      new Request(url, { headers: { Accept: "text/html" } }),
      "test",
      async () =>
        new Response(stream, {
          headers: {
            "Content-Type": "text/html",
            "X-Grain-Source": "STREAM",
            "Server-Timing": "start;dur=10",
          },
        }),
      async () => ({ match: async () => undefined, put: async (_, response) => writes.push(response) }),
      (p) => jobs.push(p),
      () => completed,
    );
    const reader = result.body.getReader();
    assert.equal(new TextDecoder().decode((await reader.read()).value), "<html>");
    assert.equal(writes.length, 0);
    completed = source;
    finish();
    await Promise.all(jobs);
    assert.equal(writes.length, expected);
    if (expected) {
      assert.equal(writes[0].headers.get("X-Grain-Source"), source);
      assert.equal(writes[0].headers.get("Server-Timing"), null);
      assert.equal(await writes[0].text(), "<html>" + tail);
    }
  }
});

function page(id) {
  return `<html><footer data-render="${id}"></footer></html>`;
}

test("latest serves stale during refresh and publishes only completed revisions", async () => {
  const store = new Map(),
    jobs = [];
  const cache = {
    match: async (key) => store.get(key.url)?.clone(),
    put: async (key, response) => store.set(key.url, response),
  };
  let renders = 0,
    checks = 0,
    partial = false;
  const gate = Promise.withResolvers();
  let current = "1.0.0@sha512-A";
  const load = (path = "/npm/discord.js/latest") =>
    serveHtml(
      new Request("https://preview.test" + path, { headers: { Accept: "text/html" } }),
      "build",
      async () =>
        new Response(partial ? "<html>" : page(++renders), {
          headers: { "Content-Type": "text/html", "X-Grain-Source": "EDGE" },
        }),
      async () => cache,
      (job) => jobs.push(job),
      () => "EDGE",
      {
        current: () => current,
        check: async (name) => {
          assert.equal(name, "discord.js");
          checks++;
          await gate.promise;
          return current;
        },
      },
    );
  const flush = () => Promise.all(jobs.splice(0));
  const expire = () => {
    for (const response of store.values())
      if (response.headers.has("X-Grain-Checked")) response.headers.set("X-Grain-Checked", "0");
  };
  assert.equal((await load()).headers.get("X-Grain-HTML"), "MISS");
  await flush();
  expire();
  assert.equal((await load()).headers.get("X-Grain-HTML"), "STALE");
  assert.equal(await (await load()).text(), page(1));
  assert.equal(checks, 1);
  gate.resolve();
  await flush();
  assert.equal((await load()).headers.get("X-Grain-HTML"), "HIT");
  assert.equal(renders, 1);
  expire();
  current = "1.0.0@sha512-B";
  partial = true;
  await load();
  await flush();
  partial = false;
  assert.equal(await (await load()).text(), page(1));
  await flush();
  const refreshed = await load();
  assert.equal(refreshed.headers.get("X-Grain-Revision"), current);
  assert.equal(await refreshed.text(), page(2));
  const pinned = "/npm/discord.js/14.28.1";
  await load(pinned);
  await flush();
  expire();
  assert.equal((await load(pinned)).headers.get("X-Grain-HTML"), "HIT");
  assert.equal(checks, 3);
  assert.match(
    store.get("https://preview.test/_html/build" + pinned).headers.get("Cache-Control"),
    /31536000/,
  );
});

test("a complete render with only a temporary pack never reaches shared HTML", async () => {
  const durable = Promise.withResolvers();
  const writes = [],
    jobs = [];
  const result = await serveHtml(
    new Request(url, { headers: { Accept: "text/html" } }),
    "build",
    async () => new Response(page(1), { headers: { "Content-Type": "text/html", "X-Grain-Source": "MISS" } }),
    async () => ({ match: async () => undefined, put: async (key) => writes.push(key.url) }),
    (p) => jobs.push(p),
    async () => ((await durable.promise) ? "MISS" : undefined),
  );
  assert.equal(await result.text(), page(1));
  assert.deepEqual(writes, []);
  durable.resolve(false);
  await Promise.all(jobs);
  assert.deepEqual(writes, []);
});
