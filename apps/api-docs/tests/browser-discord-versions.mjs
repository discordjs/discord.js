import assert from 'node:assert/strict';
import { pinRoute } from '@graindoc/server/catalog';
import { chromium } from 'playwright';
import { pins } from '../src/catalog.ts';

const origin = new URL(process.argv[2]).origin;
const runs = Number(process.argv[3] ?? 1);
const cold = process.argv.includes('--no-prefetch');
const browser = await chromium.launch();
try {
	// These requests use a separate context so that they cannot warm the measured browser.
	const check = await browser.newContext();
	const headers = { Accept: 'text/html' };
	for (const pin of pins) {
		const route = pinRoute(pin);
		const response = await check.request.get(origin + route, { headers });
		assert.equal(response.status(), 200, route);
		assert.equal(response.headers()['cache-control'], 'public, max-age=0', route);
		assert.match(response.headers()['cdn-cache-control'], /max-age=31536000, stale-while-revalidate=86400/, route);
		const html = await response.text();
		assert.ok(html.includes('overview-heading') && html.includes(route), route);
		assert.doesNotMatch(html, /<link [^>]*href="\/pinned\/[^"]+\.index"/);
		assert.doesNotMatch(html, /<link [^>]*href="[^"]+\.pack"/);
	}
	const symbol = await check.request.get(origin + '/npm/discord.js/14.27.0/Client', { headers });
	assert.equal(symbol.status(), 200);
	assert.match(symbol.headers()['cdn-cache-control'], /max-age=31536000, stale-while-revalidate=86400/);
	const latest = await check.request.get(origin + '/npm/discord.js/latest/Client', { headers });
	assert.match(latest.headers()['cdn-cache-control'], /max-age=300, stale-while-revalidate=300/);
	const missing = await check.request.get(origin + '/npm/discord.js/latest/NotARealClass', { headers });
	assert.equal(missing.status(), 404);
	assert.match(missing.headers()['cache-control'], /no-store/);
	assert.match(await symbol.text(), /aria-label="Declaration source"/);
	assert.match(await latest.text(), /<title>Client · discord\.js/);
	const client = await check.newPage();
	const response = await client.goto(origin + '/npm/discord.js/14.28.1/Client');
	assert.equal(response.status(), 200);
	assert.doesNotMatch(await response.text(), /<meta name="description"/);
	const token = client.locator('.member-row[aria-label="token"]');
	await token.waitFor();
	assert.equal(await token.locator('.member-description').count(), 0);
	assert.match(
		await client.locator('.member-row[aria-label="login"] .member-description').innerText(),
		/^Logs the client in/,
	);
	assert.doesNotMatch(await missing.text(), /<meta name="description"/);
	const login = await check.request.get(origin + '/npm/discord.js/14.28.1/Client/login', {
		headers,
	});
	assert.match(login.headers()['cdn-cache-control'], /max-age=31536000, stale-while-revalidate=86400/);
	assert.match(await login.text(), /<meta name="description" content="Logs the client in/);
	const scoped = await check.request.get(origin + '/npm/@discordjs/rest/2.6.3/REST', { headers });
	assert.equal(scoped.status(), 200);
	assert.match(await scoped.text(), /<title>REST · @discordjs\/rest/);
	for (const name of ['discord.js', '@discordjs/rest']) {
		const url = origin + '/npm/' + name + '?kind=class';
		const response = await check.request.get(url, { headers, maxRedirects: 0 });
		assert.equal(response.status(), 200, name);
		assert.ok((await response.text()).includes('<title>' + name + ' · API Reference</title>'), name);
	}
	const legacy = await check.request.get(origin + '/npm/discord.js/14.28.1?symbol=Client&symbol=login', {
		headers,
	});
	assert.equal(new URL(legacy.url()).pathname, '/npm/discord.js/14.28.1/Client/login');
	const malformed = await check.request.get(origin + '/npm/discord.js/14.28.1/unexpected', { headers });
	assert.equal(malformed.status(), 404);
	const mismatched = await check.request.get(origin + '/npm/discord.js/14.28.1/Client?id=wrong', {
		headers,
	});
	assert.equal(mismatched.status(), 404);
	assert.match(mismatched.headers()['cache-control'], /no-store/);
	await check.close();
	console.log(pins.length, 'ISR overviews and declaration paths verified');
	const samples = [[], [], []];
	for (let i = 0; i < runs; i++) {
		const page = await browser.newPage();
		page.setDefaultTimeout(20000);
		// Data Saver suppresses speculation without slowing down the actual request.
		if (cold)
			await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
		const errors = [];
		page.on('response', (r) => {
			if (r.status() >= 400) console.warn(r.status(), new URL(r.url()).pathname);
		});
		page.on('requestfailed', (r) => console.warn(r.failure()?.errorText, new URL(r.url()).pathname));
		page.on('pageerror', (e) => errors.push(e.message));
		const response = await page.goto(origin + '/');
		assert.equal(response.status(), 200);
		await page.waitForSelector('footer[data-ready=true]', { state: 'attached' });
		// Finish loading Client members before counting requests made by the version switch.
		await page.waitForLoadState('networkidle');
		const network = [];
		page.on('worker', (worker) => network.push(worker.url()));
		page.on('request', (r) => {
			const { pathname, hostname } = new URL(r.url());
			if (
				pathname.startsWith('/_serverFn/') ||
				pathname.endsWith('.wasm') ||
				hostname === 'registry.npmjs.org' ||
				pathname.startsWith('/packs/') ||
				pathname.startsWith('/pinned/')
			)
				network.push(pathname + new URL(r.url()).search);
		});
		for (const [j, v] of ['14.27.0', '14.28.1', '14.27.0'].entries()) {
			await page.locator('.version-picker summary:visible').first().click();
			const field = page.locator('input[name=version]:visible').first();
			await field.fill(v);
			const begin = performance.now();
			await field.press('Enter');
			await page.waitForFunction(
				(v) =>
					location.pathname.endsWith(v) &&
					document.querySelector('.version-picker summary')?.innerText.includes(v) &&
					document.querySelector('.overview-heading')?.offsetHeight,
				v,
			);
			const ms = Math.round(performance.now() - begin);
			samples[j].push(ms);
			console.log(
				i + 1,
				v,
				ms,
				'ms',
				network.map((path) => path.split('?')[0]),
			);
			if (j === 2) assert.deepEqual(network, []);
			else {
				assert.equal(network.length, 1, 'one query for a newly selected release');
				assert.ok(network[0].startsWith('/_serverFn/') && network[0].includes(v));
			}
			network.length = 0;
		}
		if (i === 0) {
			const rail = page.locator('.desktop-export-rail');
			await rail.locator('input[name="q"]').fill('Client');
			await rail.getByRole('link', { name: 'Client', exact: true }).click();
			await page
				.locator('.declaration-heading h2')
				.filter({ hasText: /^Client$/ })
				.waitFor();
			assert.match(page.url(), /discord.js\/14\.27\.0/);
			assert.ok(network.length > 0);
			assert.ok(network.every((path) => path.startsWith('/_serverFn/')));
		}
		assert.deepEqual(errors, []);
		await page.close();
	}
	console.log(
		'Median ms',
		samples.map((a) => a.sort((a, b) => a - b)[Math.floor(a.length / 2)]),
	);
} finally {
	await browser.close();
}
