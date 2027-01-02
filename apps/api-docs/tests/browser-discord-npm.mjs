import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { catalog } from '../src/catalog.ts';

const origin = new URL(process.argv[2]).origin;
const browser = await chromium.launch();
try {
	const context = await browser.newContext();
	const page = await context.newPage();
	const errors = [];
	const archives = [];
	page.on('pageerror', (error) => errors.push(error.message));
	page.on('request', (request) => {
		const url = new URL(request.url());
		if (url.hostname === 'registry.npmjs.org' && url.pathname.endsWith('.tgz')) archives.push(url.pathname);
	});

	// The catalog pins an older release. This one must go through the browser worker.
	await page.route('https://registry.npmjs.org/**/preview', (route) =>
		route.fulfill({ json: { name: '@discordjs/collection', version: '2.1.1' } }),
	);
	await page.goto(origin + '/npm/@discordjs/collection/preview/Collection');
	await page
		.locator('.declaration-heading h2')
		.filter({ hasText: /^Collection$/ })
		.waitFor();
	await page.locator('.member-item').first().waitFor();
	assert.deepEqual(archives, ['/@discordjs/collection/-/collection-2.1.1.tgz']);
	assert.equal(new URL(page.url()).pathname, '/npm/@discordjs/collection/2.1.1/Collection');
	assert.equal(page.workers().length, 1);
	// A full navigation throws away the first worker and route data.
	// The next article must reopen the saved SQLite image without touching npm.
	const registry = 'https://registry.npmjs.org/**';
	const offline = [];
	const blockRegistry = (route) => {
		offline.push(route.request().url());
		return route.abort();
	};
	await page.route(registry, blockRegistry);
	await page.goto(origin + '/npm/@discordjs/collection/2.1.1/Collection/mapValues?overload=2');
	const selected = page.locator('nav[aria-label=Overloads] [aria-current=page]');
	await selected.waitFor();
	assert.equal(await selected.textContent(), '2');
	await page.getByRole('navigation', { name: 'Overloads' }).getByText('1', { exact: true }).click();
	await page.locator('nav[aria-label=Overloads] [aria-current=page]').filter({ hasText: '1' }).waitFor();
	await page.goto(origin + '/npm/@discordjs/collection/2.1.1/Collection/NotAnExport');
	await page.getByText('No public declarations found here.').waitFor();
	assert.deepEqual(offline, []);
	await page.unroute(registry);

	// Force a simplified import without relying on a particular compiler bug.
	const compiler = /grain.*\.wasm(?:$|\?)/;
	await page.route(compiler, (route) => route.abort());
	archives.length = 0;
	await page.goto(origin + '/npm/discord.js/14.26.0/Client');
	await page
		.locator('.declaration-heading h2')
		.filter({ hasText: /^Client$/ })
		.waitFor();
	await page.locator('.member-item').filter({ hasText: 'login' }).first().waitFor();
	assert.deepEqual(archives, ['/discord.js/-/discord.js-14.26.0.tgz']);

	const retry = page.getByRole('button', { name: 'Retry full import' });
	await retry.waitFor();
	await page.route(registry, blockRegistry);
	await retry.click();
	await page.getByRole('button', { name: 'Import failed. Retry' }).waitFor();
	await page.reload();
	await page.locator('.member-item').filter({ hasText: 'login' }).first().waitFor();
	await retry.waitFor();
	// Keep another tab on the basic revision while this tab upgrades.
	const original = await context.newPage();
	await original.goto(page.url());
	await original.getByRole('button', { name: 'Retry full import' }).waitFor();
	await page.unroute(registry);
	await page.unroute(compiler);

	// A successful upgrade should keep the linked declaration available offline.
	await Promise.all([page.waitForEvent('domcontentloaded'), retry.click()]);
	await page.locator('.member-item').filter({ hasText: 'login' }).first().waitFor();
	assert.equal(await retry.count(), 0);
	offline.length = 0;
	await original.route(registry, blockRegistry);
	await original.locator('.member-item').getByRole('link', { name: 'login', exact: true }).first().click();
	await original
		.locator('.declaration-heading h2')
		.filter({ hasText: /^login\(\)$/ })
		.waitFor();
	await original.getByRole('button', { name: 'Retry full import' }).waitFor();
	assert.deepEqual(offline, []);
	await original.close();
	await page.route(registry, blockRegistry);
	await page.goto(origin + '/npm/discord.js/14.26.0/Client/fetchGuildPreview');
	const upgraded = page.locator('.signature code').first();
	await upgraded.getByRole('link', { name: 'GuildResolvable', exact: true }).first().waitFor();
	await upgraded.getByRole('link', { name: 'GuildPreview', exact: true }).first().waitFor();
	assert.deepEqual(offline, []);
	await page.unroute(registry);

	archives.length = 0;
	await page.goto(origin + '/npm/discord-api-types/0.38.63/RESTPutAPIApplicationCommandsResult?entry=.%2Fv10');
	await page
		.locator('.declaration-heading h2')
		.filter({ hasText: /^RESTPutAPIApplicationCommandsResult$/ })
		.waitFor();
	assert.deepEqual(archives, ['/discord-api-types/-/discord-api-types-0.38.63.tgz']);
	const signature = page.locator('.signature code').first();
	const link = signature.getByRole('link', { name: 'APIApplicationCommand', exact: true });
	await link.waitFor();
	assert.match(await signature.textContent(), /RESTPutAPIApplicationCommandsResult\s*=\s*APIApplicationCommand\[\]/);
	const href = new URL(await link.getAttribute('href'), origin);
	assert.equal(href.pathname, '/npm/discord-api-types/0.38.63/APIApplicationCommand');
	assert.equal(href.searchParams.get('entry'), './v10');
	await page.getByRole('button', { name: 'Expand one type level' }).click();
	await page.getByText('Expanded to level 1').waitFor({ state: 'attached' });
	await signature.getByRole('link', { name: 'Snowflake', exact: true }).first().waitFor();
	assert.equal(await link.count(), 0);
	assert.deepEqual(archives, ['/discord-api-types/-/discord-api-types-0.38.63.tgz']);
	// The same type on the catalog path needs one owner request and one member page.
	// Exclude speculative sidebar preloads from the request count.
	await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
	const pin = catalog.find((item) => item.name === 'discord-api-types');
	await page.goto(
		origin + '/npm/discord-api-types/' + pin.version + '/RESTPutAPIApplicationCommandsResult?entry=.%2Fv10',
	);
	await page.waitForSelector('footer[data-ready="true"]', { state: 'attached' });
	const calls = [];
	page.on('request', (request) => {
		if (request.url().includes('/_serverFn/')) calls.push(request.method());
	});
	await link.hover();
	await page.locator('.type-preview').getByText('application_id', { exact: true }).first().waitFor();
	assert.deepEqual(calls, ['GET', 'POST']);

	// A declaration without an export path is addressed by its ID alone.
	const byId = new URL(await link.getAttribute('href'), origin);
	assert.ok(byId.searchParams.has('id'));
	assert.ok(byId.pathname.includes('/' + pin.version + '/'));
	byId.pathname = byId.pathname.slice(0, byId.pathname.lastIndexOf('/'));
	await page.goto(byId.href);
	await page
		.locator('.declaration-heading h2')
		.filter({ hasText: /^APIApplicationCommand$/ })
		.waitFor();
	assert.deepEqual(errors, []);
} finally {
	await browser.close();
}
