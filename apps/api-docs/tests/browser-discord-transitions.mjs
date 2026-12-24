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
		for (const element of [name, description]) {
			await element.waitFor();
			assert.equal(await element.evaluate((node) => getComputedStyle(node).viewTransitionName), 'none');
		}

		async function checkTransition(direction) {
			await page.waitForFunction(
				(direction) => {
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
					return Math.sign(start.m41) === direction;
				},
				direction,
				{ timeout: 5000 },
			);
		}
		await login.click();
		await checkTransition(1);
		await heading.waitFor();
		for (const element of [heading, page.locator('.declaration-heading + .prose p').first()]) {
			assert.equal(await element.evaluate((node) => getComputedStyle(node).viewTransitionName), 'none');
		}
		await page.goBack();
		await checkTransition(-1);
		const search = Promise.withResolvers();
		await page.route('**/assets/search-dialog-*.js', async (route) => {
			await search.promise;
			await route.continue();
		});
		await page.getByRole('button', { name: 'Search API reference' }).click();
		await page.getByText('Loading search…').waitFor();
		search.resolve();
		await page.waitForFunction(
			() => {
				const animations = document.getAnimations();
				if (animations.some((animation) => animation.animationName === 'article-in')) return false;
				const fades = animations.filter((animation) => animation.animationName === 'article-fade');
				return (
					fades.some((animation) => animation.effect.pseudoElement?.startsWith('::view-transition-old(')) &&
					fades.some((animation) => animation.effect.pseudoElement?.startsWith('::view-transition-new('))
				);
			},
			undefined,
			{ timeout: 5000 },
		);
		await page.getByPlaceholder('Search classes, methods, events…').waitFor();
		await page.keyboard.press('Escape');
		await page.emulateMedia({ reducedMotion: 'reduce' });
		for (const element of [name, description, page.locator('.reference-content')]) {
			assert.equal(await element.evaluate((node) => getComputedStyle(node).viewTransitionName), 'none');
		}
		await page.close();
		console.log(width, 'article slide and fade, history and reduced motion passed');
	}
} finally {
	await browser.close();
}
