import assert from "node:assert/strict";
import { chromium } from "playwright";

const origin = new URL(process.argv[2]).origin;
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const title = page.locator(".declaration-heading h2");
  const api = page.locator('#package-menu a[href="/npm/discord-api-types"]');
  const ready = () => page.waitForSelector('footer[data-ready="true"]', { state: "attached" });

  for (const supersede of [false, true]) {
    await page.goto(origin + "/");
    await ready();
    // Package readiness can precede the first streamed declaration. Measure from a visible page.
    await title.filter({ hasText: /^Client$/ }).waitFor();
    const gate = Promise.withResolvers();
    const requests = [];
    const countPageReads = (request) => {
      if (request.method() === "GET" && request.url().includes("/_serverFn/")) requests.push(request.url());
    };
    page.on("request", countPageReads);
    const started = page.waitForRequest(/\/_serverFn\/.*discord-api-types/);
    const done = Promise.withResolvers();
    await page.route(
      /\/_serverFn\/.*discord-api-types/,
      async (route) => {
        await gate.promise;
        await route.continue();
        done.resolve();
      },
      { times: 1 },
    );
    await page.evaluate(() => {
      window.framesWithoutArticle = 0;
      window.firstGap = null;
      window.monitor = true;
      function check() {
        if (!window.monitor) return;
        if (!document.querySelector(".declaration-heading h2, .overview-heading")?.offsetHeight) {
          window.firstGap ??= [
            performance.now(),
            location.href,
            document.querySelector(".declaration-heading h2")?.outerHTML,
            document.querySelector(".reference-content")?.innerText?.slice(0, 160),
            document.querySelector("footer")?.outerHTML,
          ];
          window.framesWithoutArticle++;
        }
        requestAnimationFrame(check);
      }
      check();
    });
    await page.getByRole("button", { name: /Switch package/ }).click();
    await api.click();
    const first = await started;
    await page.locator(".navigation-progress").waitFor();
    // Cover the old 180ms pending threshold.
    await page.waitForTimeout(300);
    assert.equal(page.url(), origin + "/");
    assert.equal(await title.innerText(), "Client");
    if (supersede) {
      const rail = page.locator(".desktop-export-rail");
      await rail.locator('input[name="q"]').fill("Guild");
      await rail.getByRole("link", { name: "Guild", exact: true }).click();
      await title.filter({ hasText: "Guild" }).waitFor();
    }
    gate.resolve();
    await done.promise;
    if (supersede) await page.waitForLoadState("networkidle");
    const expected = supersede ? "Guild" : "discord-api-types";
    if (supersede) await title.filter({ hasText: expected }).waitFor();
    else await page.locator(".overview-heading").waitFor();
    await page.locator(".navigation-progress").waitFor({ state: "hidden" });
    if (supersede) assert.equal(new URL(page.url()).searchParams.get("symbol"), expected);
    else assert.equal(new URL(page.url()).pathname, "/npm/discord-api-types");
    const endpoint = new URL(first.url()).pathname;
    assert.equal(
      requests.filter((url) => new URL(url).pathname === endpoint).length,
      1,
      "the loader and view share one index request",
    );
    const gap = await page.evaluate(() => window.firstGap);
    if (gap) console.log(gap);
    assert.equal(
      await page.evaluate(() => {
        window.monitor = false;
        return window.framesWithoutArticle;
      }),
      0,
    );
    const indexRequests = requests.length;
    await page.goBack();
    await title.filter({ hasText: "Client" }).waitFor();
    assert.equal(page.url(), origin + "/");
    page.off("request", countPageReads);
    assert.equal(requests.length, indexRequests, "Back reuses the original package index");
    console.log("Client →", expected, "→ Back, no empty frames");
  }
  await page.goto(origin + "/open?package=discord.js&version=14.28.1&symbol=Client&symbol=login");
  await title.filter({ hasText: "login" }).waitFor();
  const url = new URL(page.url());
  assert.equal(url.pathname, "/npm/discord.js/14.28.1");
  assert.deepEqual(url.searchParams.getAll("symbol"), ["Client", "login"]);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
