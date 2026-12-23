import assert from 'node:assert/strict';
import test from 'node:test';
import { Declaration, select } from '@graindoc/aql';
import { connect } from '@graindoc/crawler/aql';
import { bindDeclarations } from '@graindoc/reference/release';
import { publicDeclarationsQuery, releaseQuery, validateDeclarationIds } from '../src/reference/queries.ts';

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

function packageView(ids, lookup, version = '14.28.1') {
	const id = { name: 'discord.js', version };
	const meta = { id, symbols: ids.map(declaration) };
	return bindDeclarations({ release: { id, view: { meta } } }, lookup).release.view;
}

test('the declaration reader batches IDs, reuses declarations and accepts results in any order', async () => {
	const reads = [];
	const view = packageView(['Client', 'Guild', 'Unused'], async (ids) => {
		reads.push(ids);
		return ids.toReversed().map(declaration);
	});
	const declarations = await Promise.all(['Client', 'Guild', 'Client'].map((name) => view.symbol(name)));
	assert.deepEqual(
		declarations.map((d) => d.id),
		['Client', 'Guild', 'Client'],
	);
	assert.equal((await view.symbol('Guild')).id, 'Guild');
	assert.deepEqual(reads, [['Client', 'Guild']]);
});

test('declaration requests split long member lists', async () => {
	const ids = Array.from({ length: 521 }, (_, i) => 'Client.' + i);
	const batches = [];
	const view = packageView(ids, async (batch) => {
		batches.push(batch);
		return batch.map(declaration);
	});
	const declarations = await Promise.all(ids.map((id) => view.symbol(id)));
	assert.deepEqual(
		declarations.map((d) => d.id),
		ids,
	);
	assert.deepEqual(
		batches.map((batch) => batch.length),
		[256, 256, 9],
	);
});

test('a missing declaration can retry without reloading other declarations', async () => {
	const reads = [];
	const view = packageView(['Client', 'Guild'], async (ids) => {
		reads.push(ids);
		return [declaration(ids[0])];
	});
	const client = view.symbol('Client');
	await assert.rejects(view.symbol('Guild'), /Unknown declaration/);
	assert.equal((await client).id, 'Client');
	assert.equal((await view.symbol('Guild')).id, 'Guild');
	assert.equal(view.symbol('Client'), client);
	assert.deepEqual(reads, [['Client', 'Guild'], ['Guild']]);
});

test('the same symbol ID in two releases reads from separate releases', async () => {
	const read = (version) => {
		const view = packageView(
			['Client'],
			async () => [{ ...declaration('Client'), documentation: { summary: version, markdown: '' } }],
			version,
		);
		return view.symbol('Client');
	};
	const versions = ['14.27.0', '14.28.1'];
	const declarations = await Promise.all(versions.map(read));
	assert.deepEqual(
		declarations.map((d) => d.documentation.summary),
		versions,
	);
});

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

test('declaration and member readers accept only bounded batches of IDs', () => {
	const href = '/npm/discord.js/14.28.1';
	const ids = ['Client', 'Client.login'];
	assert.deepEqual(validateDeclarationIds({ href, ids }), { href, ids });
	for (const invalid of [[], [''], [null], ['x'.repeat(2049)], Array(257).fill('Client')]) {
		assert.throws(() => validateDeclarationIds({ href, ids: invalid }), /Invalid IDs/);
	}
});
