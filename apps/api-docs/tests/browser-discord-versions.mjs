import assert from "node:assert/strict";
import { chromium } from "playwright";
import { pins } from "../src/catalog.ts";
import { pinRoute } from "@graindoc/reference/catalog";

const origin = new URL(process.argv[2]).origin;
const runs = Number(process.argv[3] ?? 1);
const cold = process.argv.includes("--no-prefetch");
const browser = await chromium.launch();
try {
  // These requests use a separate context so that they cannot warm the measured browser.
  const check = await browser.newContext();
  const headers = { Accept: "text/html" };
  for (const pin of pins) {
    const route = pinRoute(pin);
    const response = await check.request.get(origin + route, { headers });
    assert.equal(response.headers()["x-grain-html"], "STATIC", route);
    const html = await response.text();
    assert.ok(html.includes("overview-heading") && html.includes(route), route);
    assert.match(html, /<link [^>]*href="\/pinned\/[^"]+\.index"/);
    assert.doesNotMatch(html, /<link [^>]*href="[^"]+\.pack"/);
  }
  const symbol = await check.request.get(origin + "/npm/discord.js/14.27.0/Client", { headers });
  assert.notEqual(symbol.headers()["x-grain-html"], "STATIC");
  assert.match(symbol.headers()["cache-control"], /s-maxage=31536000/);
  const latest = await check.request.get(origin + "/npm/discord.js/latest/Client", { headers });
  assert.match(latest.headers()["cache-control"], /s-maxage=300,/);
  const missing = await check.request.get(origin + "/npm/discord.js/latest/NotARealClass", { headers });
  assert.equal(missing.status(), 404);
  assert.match(missing.headers()["cache-control"], /no-store/);
  assert.match(await symbol.text(), /aria-label="Declaration source"/);
  assert.match(await latest.text(), /<meta name="description" content="[^"]+"/);
  assert.doesNotMatch(await missing.text(), /<meta name="description"/);
  const login = await check.request.get(origin + "/npm/discord.js/14.28.1/Client/login", {
    headers,
  });
  assert.match(await login.text(), /<meta name="description" content="Logs the client in/);
  const scoped = await check.request.get(origin + "/npm/@discordjs/rest/2.6.3/REST", { headers });
  assert.equal(scoped.status(), 200);
  assert.match(await scoped.text(), /<title>REST · @discordjs\/rest/);
  const legacy = await check.request.get(origin + "/npm/discord.js/14.28.1?symbol=Client&symbol=login", {
    headers,
  });
  assert.equal(new URL(legacy.url()).pathname, "/npm/discord.js/14.28.1/Client/login");
  const malformed = await check.request.get(origin + "/npm/discord.js/14.28.1/unexpected", { headers });
  assert.equal(malformed.status(), 404);
  await check.close();
  console.log(pins.length, "static overviews and declaration paths verified");
  const samples = [[], [], []];
  for (let i = 0; i < runs; i++) {
    const page = await browser.newPage();
    page.setDefaultTimeout(20000);
    // Data Saver suppresses speculation without slowing down the actual request.
    if (cold)
      await page.addInitScript(() =>
        Object.defineProperty(navigator, "connection", { value: { saveData: true } }),
      );
    const errors = [];
    page.on("response", (r) => {
      if (r.status() >= 400) console.warn(r.status(), new URL(r.url()).pathname);
    });
    page.on("requestfailed", (r) => console.warn(r.failure()?.errorText, new URL(r.url()).pathname));
    page.on("pageerror", (e) => errors.push(e.message));
    const response = await page.goto(origin + "/");
    assert.notEqual(response.headers()["x-grain-html"], "STATIC");
    await page.waitForSelector("footer[data-ready=true]", { state: "attached" });
    // Finish loading Client members before counting requests made by the version switch.
    await page.waitForLoadState("networkidle");
    const original = await page.locator(".version-picker summary:visible").first().innerText();
    const network = [];
    page.on("request", (r) => {
      const { pathname, hostname } = new URL(r.url());
      if (
        pathname.startsWith("/_serverFn/") ||
        pathname.includes("extract.worker") ||
        pathname.endsWith(".wasm") ||
        hostname === "registry.npmjs.org" ||
        pathname.startsWith("/packs/") ||
        pathname.startsWith("/pinned/")
      )
        network.push(pathname + new URL(r.url()).search);
    });
    for (const [j, v] of ["14.27.0", "14.28.1", "14.27.0"].entries()) {
      await page.locator(".version-picker summary:visible").first().click();
      const field = page.locator("input[name=version]:visible").first();
      await field.fill(v);
      const indexBefore = await page.evaluate(
        (v) => performance.getEntriesByType("resource").some((r) => r.name.endsWith("/" + v + ".index")),
        v,
      );
      const begin = performance.now();
      await field.press("Enter");
      await page.waitForFunction(
        (v) =>
          location.pathname.endsWith(v) &&
          document.querySelector(".version-picker summary")?.innerText.includes(v) &&
          document.querySelector(".overview-heading")?.offsetHeight,
        v,
      );
      const ms = Math.round(performance.now() - begin);
      samples[j].push(ms);
      console.log(i + 1, v, ms, "ms", indexBefore ? "index preloaded" : "", network);
      if (j === 2 || (j === 1 && original.includes(v))) assert.deepEqual(network, []);
      else if (!original.includes(v)) {
        const indexes = await page.evaluate(
          (v) =>
            performance.getEntriesByType("resource").filter((r) => r.name.endsWith("/" + v + ".index"))
              .length,
          v,
        );
        assert.equal(indexes, 1);
        if (cold) assert.equal(network.length, 1);
        assert.ok(
          network.every((path) => path.startsWith("/pinned/") && path.endsWith("/" + v + ".index")),
        );
      }
      network.length = 0;
    }
    if (i === 0) {
      const rail = page.locator(".desktop-export-rail");
      await rail.locator('input[name="q"]').fill("Client");
      await rail.getByRole("link", { name: "Client", exact: true }).click();
      await page
        .locator(".declaration-heading h2")
        .filter({ hasText: /^Client$/ })
        .waitFor();
      assert.match(page.url(), /discord.js\/14\.27\.0/);
      assert.ok(network.length > 0);
      assert.ok(network.every((path) => path.startsWith("/_serverFn/")));
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log(
    "Median ms",
    samples.map((a) => a.sort((a, b) => a - b)[Math.floor(a.length / 2)]),
  );
} finally {
  await browser.close();
}
