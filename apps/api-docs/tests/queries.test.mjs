import assert from 'node:assert/strict';
import test from 'node:test';
import { Declaration, select } from '@graindoc/aql';
import { connect } from '@graindoc/crawler/aql';
import {
	publicDeclarationsQuery,
	releaseQuery,
	validateDeclarationId,
	validatePreview,
	validateRelease,
} from '../src/queries.ts';

function declaration(id) {
	return {
		id,
		name: id,
		path: [id],
		kind: 'class',
		visibility: 'public',
		release: 'public',
		signature: { text: '' },
		documentation: { summary: id, markdown: '' },
	};
}

test('public declarations are scoped to the requested package URI without reading bodies', async (context) => {
	const db = connect();
	context.after(() => db.close());
	function attach(uri, name) {
		const symbols = [
			declaration(name),
			{ ...declaration('Secret'), hidden: true },
			{ ...declaration('Internal'), visibility: 'private' },
		];
		db.attach(
			{
				meta: { id: { name: 'discord.js', version: '14.28.1' }, symbols },
				symbol() {
					assert.fail('Unexpected declaration body read');
				},
			},
			uri,
		);
	}
	attach('/npm/discord.js/latest', 'Latest');
	attach('/npm/discord.js/14.28.1', 'Pinned');
	function names(href) {
		const release = releaseQuery(validateRelease(href));
		return db.all(select({ name: Declaration.name }).from(publicDeclarationsQuery(release)));
	}
	assert.deepEqual(await names('/npm/discord.js'), [{ name: 'Latest' }]);
	assert.deepEqual(await names('/npm/discord.js/14.28.1'), [{ name: 'Pinned' }]);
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
