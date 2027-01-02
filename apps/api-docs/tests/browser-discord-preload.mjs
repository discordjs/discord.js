import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch();
try {
	const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
	page.setDefaultTimeout(15000);
	const reads = [];
	page.on('request', (request) => {
		if (request.url().includes('/_serverFn/')) reads.push(request.url());
	});
	await page.goto(new URL('/', process.argv[2]).href, { waitUntil: 'domcontentloaded' });
	await page.waitForSelector('footer[data-ready=true]', { state: 'attached' });
	const rail = page.locator('.desktop-export-rail');
	const filter = rail.locator('input[name=q]');
	await filter.fill('GuildAuditLogs');
	await rail.getByRole('link', { name: 'GuildAuditLogs', exact: true }).waitFor();
	const preload = page.waitForResponse(
		(response) => response.url().includes('/_serverFn/') && response.url().includes('ClientPresence'),
	);
	await filter.fill('ClientPresence');
	const result = await preload;
	assert.equal(result.status(), 200);
	await result.finished();
	assert.ok(!reads.some((url) => url.includes('GuildAuditLogs')), 'Passing results should not preload');
	assert.ok(!reads.some((url) => !url.includes('symbol')), 'Visible links should reuse the current package');
	const link = rail.getByRole('link', { name: 'ClientPresence', exact: true });
	await link.evaluate((a) => {
		window.clicked = performance.now();
		a.click();
	});
	await page.waitForFunction(() => document.querySelector('.declaration-heading h2')?.textContent === 'ClientPresence');
	const elapsed = await page.evaluate(() => Math.round(performance.now() - window.clicked));
	assert.equal(reads.filter((url) => url === result.url()).length, 1, 'Click should reuse the preloaded article');
	console.log('ClientPresence preloaded once, click to heading', elapsed, 'ms');
} finally {
	await browser.close();
}
