import assert from 'node:assert/strict';
import test from 'node:test';
import { pinRoute } from '@graindoc/server/catalog';
import { pinnedAsset } from '@graindoc/server/paths';
import { site, pins } from '../src/catalog.ts';

const { latestPackage, target } = site;

test('build inputs are unique exact releases and never alias latest', () => {
	const assets = new Set();
	for (const pin of pins) {
		const path = pinRoute(pin);
		assert.equal(latestPackage(path), undefined);
		assert.equal(target(path).pkg, pin);
		assert.equal(target(path).id.version, pin.version);
		const key = pinnedAsset(pin, 'digest');
		assert.doesNotMatch(key, /[@%?#]/);
		assets.add(key);
	}
	assert.equal(assets.size, pins.length);
});

test('unversioned and latest stay dynamic and unknown pins remain client-side', () => {
	for (const href of ['/', '/npm/discord.js', '/npm/discord.js/latest']) {
		assert.equal(target(href).latest, true);
	}
	assert.equal(target('/npm/discord.js/14.20.0').pkg, undefined);
	assert.equal(target('/npm/discord.js/14.27.0?entry=.%2Fother').pkg, undefined);
});

test('only Discord packages are extracted at build time', () => {
	for (const { name } of pins) assert.match(name, /^(?:discord\.js|discord-api-types|@discordjs\/[a-z-]+)$/);
});

test('nested declarations and entry conditions keep their URL order', () => {
	const { selected } = target(
		'/npm/discord.js/14.28.1?entry=.&condition=import&condition=types&symbol=Client&symbol=login',
	);
	assert.deepEqual(selected.path, ['Client', 'login']);
	assert.deepEqual(selected.entryPoint.conditions, ['import', 'types']);
});

test('an entry URL with no conditions allows npm to resolve the default variant', () => {
	const { selected } = target('/npm/discord-api-types/0.38.63?entry=.%2Fv10');
	assert.deepEqual(selected.entryPoint, { path: './v10' });
});
