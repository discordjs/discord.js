import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base = new URL(process.argv[2]);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1360, height: 880 } });
const errors = [];
page.on('pageerror', (e) => {
	errors.push(e.message);
	console.log(e.message.slice(0, 180));
});
// Isolate requests caused by the action under test from speculative preloads.
await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
page.setDefaultTimeout(9000);
const link = (name) => page.getByRole('link', { name, exact: true }).first();
const heading = async (name) => {
	await page.waitForFunction(
		(name) => document.querySelector('.declaration-heading h2')?.textContent?.replace(/\(\)$/, '') === name,
		name,
	);
	console.log(name, page.url(), await page.locator('footer').first().getAttribute('data-render'));
};
try {
	const packs = [];
	const marks = [];
	const calls = [];
	page.on('request', (request) => {
		if (request.url().includes('_serverFn/')) calls.push(request);
		if (new URL(request.url()).pathname === '/marks/discord.js.svg') marks.push(request.url());
		if (request.url().includes('/packs/') || /\.(pack|index)$/.test(new URL(request.url()).pathname))
			packs.push(new URL(request.url()));
	});
	// A server-rendered article includes the information needed to filter and show override badges.
	const members = page.getByRole('searchbox', { name: 'Filter members' });
	const res = await page.goto(base.href, { waitUntil: 'commit' });
	assert.equal(res.request().redirectedFrom(), null);
	assert.equal(res.status(), 200);
	const html = await res.text();
	assert.doesNotMatch(html, /[A-Za-z0-9+/]{10000}/);
	await page.locator('[aria-label="Declaration source"]').first().waitFor();
	await members.waitFor();
	assert.match(html, /<input[^>]*aria-label="Filter members"[^>]*disabled/);
	await members.fill('destroy');
	await page.locator('.member-origin').filter({ hasText: 'Overrides' }).first().waitFor();
	await members.fill('');
	assert.equal(calls.length, 0, 'Client should render overrides without browser lookups');
	assert.match(html, /Declaration source/);
	await heading('Client');
	const version = await page.locator('footer[data-render]').getAttribute('data-render');
	assert.equal(await page.locator('img[src="/marks/discord.js.svg"]').count(), 0);
	await page.waitForLoadState('load');
	await page.evaluate(() => document.fonts.ready);
	const header = page.locator('.site-header');
	assert.ok((await header.boundingBox()).height < 72);
	assert.equal(await header.locator('.wordmark').innerText(), 'discord.js');
	await page.waitForSelector('footer[data-ready="true"]', { state: 'attached' });
	assert.equal(await page.locator('.declaration-kind').innerText(), 'Class');
	const classes = page.locator('.desktop-export-rail .nav-group[open] ul').first();
	const row = classes.locator('a[aria-current]').first();
	assert.ok((await row.boundingBox()).height <= 34);
	await classes.evaluate((list) => (list.scrollTop = list.scrollHeight));
	await page.waitForFunction(() => {
		const list = document.querySelector('.desktop-export-rail .nav-group[open] ul');
		return Math.abs(list.lastElementChild.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom) < 1;
	});
	const dependencies = page.locator('.dependency-list').first();
	assert.equal(await dependencies.getAttribute('open'), null);
	await dependencies.locator('summary').click();
	await dependencies.getByRole('link').first().waitFor();
	await dependencies.locator('summary').click();

	const filter = page.getByRole('searchbox', { name: 'Filter events' });
	const events = page.locator('.events-table tbody');
	// The event table hydrates independently of the reference shell.
	await events.nth(12).waitFor({ state: 'attached' });
	const total = await events.count();
	assert.ok(total > 12);
	await filter.fill('MESSAGECREATE');
	assert.equal(await events.count(), 1);
	assert.match(await events.innerText(), /messageCreate/);
	await filter.fill('zzzzz-no-event');
	await page.getByText('No matching events.').waitFor();
	await filter.fill('');
	assert.equal(await events.count(), total);
	await filter.blur();
	await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));

	await page.locator('.member-origin').first().waitFor();
	assert.equal(await page.locator('#inherited-members').count(), 0);
	assert.equal(await page.locator('#members').count(), 1);
	const rows = page.locator('.member-list .member-row');
	assert.equal(await rows.count(), Number(await page.locator('#members [data-slot=badge]').innerText()));
	const inherited = rows.filter({ hasText: 'rest: REST' });
	assert.equal(await inherited.locator('.member-origin').innerText(), 'Inherited');
	assert.match(await inherited.getAttribute('href'), /\/BaseClient\/rest(?:\?|$)/);
	const override = rows.filter({ hasText: 'destroy()' });
	assert.equal(await override.locator('.member-origin').innerText(), 'Overrides');
	assert.match(await override.getAttribute('href'), /\/Client\/destroy(?:\?|$)/);
	await members.fill('asyncDispose');
	assert.equal(await rows.count(), 1);
	assert.equal(await rows.locator('.member-origin').innerText(), 'Inherited');
	await members.fill('login');
	const login = page.locator('.member-row').first();
	assert.match(await login.innerText(), /login\(token\?: string\): Promise<string>/);
	assert.match(await login.innerText(), /Logs the client in/);
	await page.setViewportSize({ width: 390, height: 844 });
	assert.match(await login.innerText(), /login\(\)/);
	assert.doesNotMatch(await login.innerText(), /Promise|token/);
	await members.fill('destroy');
	assert.equal(await rows.locator('.member-origin').innerText(), 'Overrides');
	await members.fill('asyncDispose');
	assert.equal(await rows.locator('.member-origin').innerText(), 'Inherited');
	assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
	await members.fill('login');
	assert.match(await login.innerText(), /Logs the client in/);
	await page.setViewportSize({ width: 1360, height: 880 });
	await members.fill('');
	await members.blur();
	assert.equal(calls.length, 0, 'Filtering loaded members should not request more data');
	await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
	await page.getByRole('button', { name: 'Search API reference' }).waitFor();
	await page.keyboard.press('Control+k');
	const search = page.getByPlaceholder('Search classes, methods, events…');
	const beforeSearch = calls.length;
	await search.fill('Client.login');
	await page.getByRole('option').first().filter({ hasText: 'Client.login' }).waitFor();
	assert.equal(calls.length, beforeSearch);
	await page.keyboard.press('Enter');
	await heading('login');
	// Home follows latest. Search links to the resolved, pinned version.
	const isPackageRead = (req) => !req.url().includes('symbol') && !req.url().includes('href');
	const packageReads = calls.filter(isPackageRead);
	assert.equal(packageReads.length, 0, 'Home already provided this package for the first symbol click');
	assert.equal(new URL(page.url()).pathname, `/npm/discord.js/${version}/Client/login`);
	await page.goBack();
	await heading('Client');
	await page.locator('.desktop-export-rail input[name=q]').fill('Guild');
	await page.locator('.desktop-export-rail').getByRole('link', { name: 'Guild', exact: true }).click();
	await heading('Guild');
	const guild = calls.find((req) => req.url().includes('Guild'));
	assert.equal(guild?.method(), 'GET');
	assert.match(
		(await guild.response()).headers()['cdn-cache-control'],
		/max-age=31536000, stale-while-revalidate=86400/,
	);
	assert.deepEqual(calls.filter(isPackageRead), packageReads);
	assert.equal(await header.getByRole('link', { name: /^API (Types|Reference)$/ }).count(), 0);
	await header.getByRole('button', { name: /Switch package/ }).click();
	await page.locator('#package-menu a[href="/npm/discord-api-types"]').click();
	await page.locator('.overview-heading').waitFor();
	assert.equal(new URL(page.url()).pathname, '/npm/discord-api-types');
	assert.deepEqual(packs, []);
	await header.getByRole('button', { name: /Switch package/ }).click();
	assert.equal(await page.locator('[popovertarget="package-menu"]').count(), 1);
	assert.equal(await header.locator('.wordmark + .package-trigger').count(), 1);
	assert.equal(await page.locator('#package-menu input').count(), 0);
	await page.locator('#package-menu a[aria-current]:focus').waitFor();
	await page.keyboard.press('ArrowDown');
	assert.match(await page.locator('#package-menu a:focus').innerText(), /builders/);
	await page.locator('#package-menu a').filter({ hasText: '@discordjs/rest' }).click();
	await page.locator('.overview-heading').filter({ hasText: '@discordjs/rest' }).waitFor();
	// The previous page also has REST-prefixed declarations.
	await page.keyboard.press('Control+k');
	await search.fill('REST');
	await page.getByRole('option').first().getByText('REST', { exact: true }).waitFor();
	await page.keyboard.press('Enter');
	await heading('REST');
	assert.match(page.url(), /\/npm\/@discordjs\/rest\/[^/]+\/REST(?:[?#]|$)/);
	await page.getByRole('button', { name: /Switch to dark mode/ }).click();
	assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
	await link('History').click();
	await page.getByRole('heading', { name: 'History', exact: true }).waitFor();
	await page
		.getByRole('main')
		.getByRole('link', { name: /^discord\.js / })
		.first()
		.waitFor();
	await page.keyboard.press('Control+k');
	await page.locator('input[aria-label="Filter releases"]:focus').waitFor();
	assert.equal(new URL(page.url()).pathname, '/history');
	assert.equal(await page.locator('a[href^="/explore"]').count(), 0);
	await page
		.getByRole('button', { name: /^Bookmark discord\.js@/ })
		.first()
		.click();
	await link('Bookmarks').click();
	await page.getByRole('heading', { name: 'Bookmarks', exact: true }).waitFor();
	const releases = page.getByRole('searchbox', { name: 'Filter releases' });
	await page.keyboard.press('/');
	await page.locator('input[aria-label="Filter releases"]:focus').waitFor();
	await page.keyboard.press('/');
	assert.equal(await releases.inputValue(), '/');
	await releases.fill('unrelated');
	await page.getByText('No matching releases.').waitFor();
	await releases.fill('');
	await page.getByRole('button', { name: /^Remove bookmark for discord\.js@/ }).click();
	await page.getByText('Bookmark a release to see it here.').waitFor();
	await page.setViewportSize({ width: 390, height: 844 });
	await header.locator('.wordmark').click();
	await heading('Client');
	await header.getByRole('button', { name: /Switch package/ }).click();
	assert.ok((await header.boundingBox()).height < 54);
	await page.locator('#package-menu a[href="/npm/discord-api-types"]').waitFor();
	await page.locator('#package-menu').getByRole('link', { name: 'History' }).waitFor();
	assert.ok((await page.locator('#package-menu').boundingBox()).x >= 0);
	await page.keyboard.press('Escape');
	await page.locator('.mobile-export-trigger').click();
	await page.getByRole('dialog').getByPlaceholder('Find a symbol…').fill('Message');
	await page.getByRole('dialog').getByRole('link', { name: 'Message', exact: true }).click();
	await heading('Message');
	assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
	await page.goto(new URL('/npm/discord.js?symbol=Guild.fetchAuditLogs', base).href);
	await heading('fetchAuditLogs');
	const code = page.locator('.signature .code-scroll');
	await code.getByRole('link', { name: 'GuildAuditLogsFetchOptions', exact: true }).waitFor();
	assert.match(await code.textContent(), /fetchAuditLogs<\n  Event/);
	for (const width of [320, 390, 1024, 1280, 1440]) {
		await page.setViewportSize({ width, height: 820 });
		assert.ok(await code.evaluate((el) => el.scrollWidth <= el.clientWidth), 'signature overflow at ' + width);
	}
	await page.evaluate(() => {
		Object.defineProperty(navigator, 'clipboard', {
			value: {
				writeText: async (text) => {
					window.copied = text;
				},
			},
		});
	});
	await page.locator('.signature .copy-button').click();
	await page.waitForFunction(() => window.copied);
	assert.match(await page.evaluate(() => window.copied), /fetchAuditLogs<Event extends/);
	assert.deepEqual(marks, []);
	assert.deepEqual(errors, []);
} finally {
	console.log(
		page.url(),
		(
			await page
				.locator('body')
				.innerText()
				.catch(() => '')
		).slice(0, 140),
	);
	await browser.close();
}
