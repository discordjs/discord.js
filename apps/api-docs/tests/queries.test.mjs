import assert from 'node:assert/strict';
import test from 'node:test';
import { Declaration, select } from '@graindoc/aql';
import { connect } from '@graindoc/crawler/aql';
import { publicDeclarationsQuery, releaseQuery, validateDeclarationId } from '../src/reference/queries.ts';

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

test('public declarations are scoped to the requested package URI without reading bodies', async (t) => {
	const db = connect();
	t.after(() => db.close());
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
	const names = (href) => db.all(select({ name: Declaration.name }).from(publicDeclarationsQuery(releaseQuery(href))));
	assert.deepEqual(await names('/npm/discord.js'), [{ name: 'Latest' }]);
	assert.deepEqual(await names('/npm/discord.js/14.28.1'), [{ name: 'Pinned' }]);
});

test('linked declarations require a single valid ID', () => {
	const href = '/npm/discord.js/14.28.1';
	assert.deepEqual(validateDeclarationId({ href, id: 'Client' }), { href, id: 'Client' });
	for (const id of [[], '', null, 'x'.repeat(2049)]) {
		assert.throws(() => validateDeclarationId({ href, id }), /Invalid declaration ID/);
	}
});
