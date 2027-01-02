import assert from "node:assert/strict";
import { chromium } from "playwright";

// Hold only the rows chunk. The page should hydrate, and the event filter
// should accept input while React is hydrating the table separately.
const browser = await chromium.launch();
const gate = Promise.withResolvers();
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const rows = "**/assets/event-rows-*.js";
  await page.route(rows, async (route) => {
    await gate.promise;
    await route.continue();
  });
  const requested = page.waitForRequest(rows);
  await page.goto(new URL("/", process.argv[2]).href, { waitUntil: "commit" });
  await requested;
  await page.locator('footer[data-ready="true"]').waitFor({ state: "attached" });
  assert.equal(await page.locator(".declaration-heading h2:visible").textContent(), "Client");
  const filter = page.getByRole("searchbox", { name: "Filter events" });
  await filter.fill("messageCreate");
  assert.equal(await filter.inputValue(), "messageCreate");
  gate.resolve();
  await page.waitForFunction(() => document.querySelectorAll(".events-table tbody").length === 1);
  assert.match(await page.locator(".events-table tbody").innerText(), /messageCreate/);
  await filter.clear();
  await page.waitForFunction(() => document.querySelectorAll(".events-table tbody").length > 12);
  assert.deepEqual(errors, []);
  console.log(
    "Client ready with event rows stalled. Filter restored",
    await page.locator(".events-table tbody").count(),
    "events.",
  );
} finally {
  gate.resolve();
  await browser.close();
}
