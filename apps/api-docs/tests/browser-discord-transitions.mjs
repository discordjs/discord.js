import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch();
try {
	for (const width of [1440, 390]) {
		const page = await browser.newPage({ viewport: { width, height: 844 } });
		await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
		await page.goto(new URL('/', process.argv[2]).href);
		await page.waitForSelector('footer[data-ready=true]', { state: 'attached' });
		const login = page.locator('.member-row[aria-label="login"]');
		const heading = page.locator('.declaration-heading h2').filter({ hasText: 'login' });
		const name = login.locator('strong');
		const description = login.locator('.member-description');
		await login.scrollIntoViewIfNeeded();
		const names = await login.evaluate((row) =>
			['strong', '.member-description'].map(
				(selector) => getComputedStyle(row.querySelector(selector)).viewTransitionName,
			),
		);
		assert.equal(new Set(names).size, 2);
		assert.ok(!names.includes('none'));

		// Both snapshots must animate together, including on history navigation.
		async function checkTransition(direction) {
			await page.waitForFunction(
				({ expected, direction }) => {
					const active = document.getAnimations();
					const article = active.filter(
						(animation) => animation.effect.pseudoElement === '::view-transition-new(article)',
					);
					const slide = article.find((animation) => animation.animationName === 'article-in');
					const fade = article.find((animation) => animation.animationName === 'article-fade');
					if (!slide || !fade) return false;
					const frames = fade.effect.getKeyframes();
					if (Number(frames[0].opacity) !== 0 || Number(frames.at(-1).opacity) !== 1) return false;
					const start = new DOMMatrix(slide.effect.getKeyframes()[0].transform);
					if (Math.sign(start.m41) !== direction) return false;
					const animations = active.map((animation) => animation.effect.pseudoElement);
					return expected.every((key) =>
						['group', 'old', 'new'].every((part) => animations.includes(`::view-transition-${part}(${key})`)),
					);
				},
				{ expected: names, direction },
				{ timeout: 5000 },
			);
		}
		await login.click();
		await checkTransition(1);
		await heading.waitFor();
		await page.goBack();
		await checkTransition(-1);
		await page.emulateMedia({ reducedMotion: 'reduce' });
		for (const element of [name, description, page.locator('.reference-content')]) {
			assert.equal(await element.evaluate((node) => getComputedStyle(node).viewTransitionName), 'none');
		}
		await page.close();
		console.log(width, 'member transitions, history and reduced motion passed');
	}
} finally {
	await browser.close();
}
