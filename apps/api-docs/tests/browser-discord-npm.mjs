import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const origin = new URL(process.argv[2]).origin;
const browser = await chromium.launch();
try {
	const page = await browser.newPage();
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
	// This unpinned release exercises the TypeScript fallback in Chromium.
	// Reading members must reuse the result even if the WASI compiler trapped.
	archives.length = 0;
	await page.goto(origin + '/npm/discord.js/14.26.0/Client');
	await page
		.locator('.declaration-heading h2')
		.filter({ hasText: /^Client$/ })
		.waitFor();
	await page.locator('.member-item').filter({ hasText: 'login' }).first().waitFor();
	assert.deepEqual(archives, ['/discord.js/-/discord.js-14.26.0.tgz']);

	archives.length = 0;
	await page.goto(origin + '/npm/discord-api-types/0.38.63/RESTPutAPIApplicationCommandsResult?entry=.%2Fv10');
	await page
		.locator('.declaration-heading h2')
		.filter({ hasText: /^RESTPutAPIApplicationCommandsResult$/ })
		.waitFor();
	assert.deepEqual(archives, ['/discord-api-types/-/discord-api-types-0.38.63.tgz']);
	assert.deepEqual(errors, []);
} finally {
	await browser.close();
}
