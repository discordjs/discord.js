import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogId, validateDeclarationId, validatePreview, validateRelease } from '../src/queries.ts';

test('catalog queries keep the latest alias separate from pinned versions', () => {
	assert.equal(catalogId(validateRelease('/npm/discord.js')).version, 'latest');
	assert.deepEqual(catalogId(validateRelease('/npm/discord.js/14.28.1')), {
		ecosystem: 'npm',
		name: 'discord.js',
		version: '14.28.1',
	});
});

test('linked declarations require a single valid ID', () => {
	const href = '/npm/discord.js/14.28.1';
	assert.deepEqual(validateDeclarationId({ href, id: 'Client' }), { href, id: 'Client' });
	for (const id of [[], '', null, 'x'.repeat(2_049)]) {
		assert.throws(() => validateDeclarationId({ href, id }), /Invalid declaration ID/);
	}
});

test('preview requests accept one bounded page of declaration IDs', () => {
	const href = '/npm/discord.js/14.28.1';
	const ids = Array.from({ length: 48 }, (_, index) => String(index));
	assert.deepEqual(validatePreview({ href, ids }), { href, ids });
	for (const invalid of [undefined, 'Client', [], [...ids, 'extra'], ['ok', ''], [null]]) {
		assert.throws(() => validatePreview({ href, ids: invalid }));
	}
});

test('only server-backed releases can reach the package and article queries', () => {
	assert.equal(validateRelease('/npm/discord.js/latest?symbol=Client').latest, true);
	assert.equal(validateRelease('/npm/@discordjs/rest/2.6.3').pkg.name, '@discordjs/rest');
	assert.throws(() => validateRelease('/npm/discord.js/0.0.1'));
	assert.throws(() => validateRelease('/npm/discord.js/latest?entry=./other'));
	assert.throws(() => validateRelease('/npm/unlisted/latest'));
});
