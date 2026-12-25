import assert from 'node:assert/strict';
import test from 'node:test';
import { Export, Package, select } from '@graindoc/aql';
import { sqlite } from '@graindoc/client/sqlite';
import { readPackage } from '../src/package-query.ts';
import { createRelease } from '../src/ui/release.ts';

const id = { ecosystem: 'npm', name: 'sample', version: '1.0.0' };
const esm = { path: '.', conditions: ['import'] };
const cjs = { path: '.', conditions: ['require'] };
const owner = {
	id: 'owner',
	name: 'Client',
	kind: 'class',
	path: ['Client'],
	visibility: 'public',
	release: 'public',
	signature: { text: 'class Client' },
	documentation: { summary: '', markdown: '' },
};

test('navigation preserves public aliases, conditions, overload order and unexported children', async (context) => {
	const db = await sqlite(':memory:');
	context.after(() => db.close());
	const methods = [1, 2].map((overload) => ({
		...owner,
		id: 'on' + overload,
		name: 'on',
		parent: owner.id,
		path: ['Client', 'on'],
		kind: 'method',
		overload,
	}));
	const extra = { ...owner, id: 'T', name: 'T', path: ['Client', 'T'], kind: 'type-parameter', parent: 'owner' };
	const symbols = [
		owner,
		...methods,
		extra,
		{ ...owner, id: 'hidden', hidden: true },
		{ ...extra, id: 'hidden-child', parent: 'hidden' },
		{ ...extra, id: 'hidden-leaf', parent: 'hidden-child' },
		{ ...owner, id: 'private', visibility: 'private', path: ['private'] },
		{ ...owner, id: 'inner', parent: 'private', path: ['private', 'Inner'] },
	];
	const routes = [
		{ path: ['Restricted'], release: 'internal', target: { target: 'owner' }, entry_point: esm },
		{ path: ['Public'], target: { target: 'inner' }, entry_point: esm },
		{ path: ['Renamed'], target: { target: 'owner' }, entry_point: esm },
		{ path: ['Legacy'], target: { target: 'owner' }, entry_point: cjs },
		{ path: owner.path, target: { target: 'owner' }, entry_point: esm },
		...methods.map((method) => ({ path: method.path, target: { target: method.id }, entry_point: esm })),
		{ path: ['Client.on'], target: { target: 'owner' }, entry_point: esm },
	];
	await db.save({ format_version: 1, packages: [{ id, language: 'typescript', symbols, exports: routes }] });
	const expected = (await db.all(select(Export).from(select(Package))))
		.filter((route) => route.symbolId === owner.id && route.release === 'public')
		.map((route) => route.path);
	const data = await readPackage(db, select(Package));
	for (const copy of [structuredClone(data), JSON.parse(JSON.stringify(data))]) {
		const { view } = createRelease(copy, undefined, { symbol: () => assert.fail('unexpected body read') }).release;
		const ids = (path, entryPoint) => view.lookup(path, { entryPoint }).map((item) => item.symbol.id);
		assert.deepEqual(ids(['Restricted'], esm), []);
		assert.deepEqual(ids(['Public'], esm), ['inner']);
		assert.equal(view.summary('hidden-leaf'), undefined);
		assert.deepEqual(ids(['Client', 'on'], esm), ['on1', 'on2']);
		assert.deepEqual(ids(['Client.on'], esm), ['owner']);
		assert.deepEqual(ids(['Legacy'], esm), []);
		assert.deepEqual(ids(['Legacy'], cjs), ['owner']);
		assert.deepEqual(
			view.exportsOf('owner').map((item) => item.export.path),
			expected,
		);
		assert.equal(view.summary('T').parent, 'owner');
		assert.equal(view.summary('hidden-child'), undefined);
		assert.equal(view.summary('hidden'), undefined);
	}
});
