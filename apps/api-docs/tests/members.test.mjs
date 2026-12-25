import assert from 'node:assert/strict';
import test from 'node:test';
import { sqlite } from '@graindoc/client/sqlite';
import { storedTypeView } from '@graindoc/npm/store';
import { readArticle } from '../src/article-query.ts';
import { getMembers, getPreviewRows } from '../src/members.ts';
import { releaseQuery } from '../src/queries.ts';

const shared = { visibility: 'public', release: 'public', documentation: { summary: '', markdown: '' } };

function classSymbol(name, base) {
	const reference = { spelling: base, span: [0, base.length], reference: { target: base } };
	const heritage = [{ kind: 'extends', type: { text: base, references: [reference] } }];
	return { ...shared, id: name, name, path: [name], kind: 'class', signature: { text: name, heritage } };
}

function method(parent, name) {
	return {
		...shared,
		id: parent + '.' + name,
		name,
		parent,
		path: [parent, name],
		kind: 'method',
		signature: { text: name + '(): void' },
	};
}

test('previews preserve duplicate and missing slots and include visible internal members', async (context) => {
	const db = await sqlite(':memory:');
	context.after(() => db.close());
	const id = { name: 'previews', ecosystem: 'npm', version: '1.0.0' };
	const symbols = [
		classSymbol('Owner', 'Base'),
		{
			...method('Owner', 'run'),
			release: 'internal',
			signature: { text: 'run(): void', result: 'void' },
			source: { file: 'owner.ts', start: [4, 1], end: [4, 12] },
		},
		{ ...method('Owner', 'hidden'), hidden: true },
		{ ...method('Owner', 'private'), visibility: 'private' },
		{ ...method('Owner', 'protected'), visibility: 'protected' },
	];
	await db.save({ format_version: 1, packages: [{ id, language: 'typescript', symbols, exports: [] }] });
	const release = releaseQuery(db, id);
	const linked = await readArticle(release, id.name, { path: [], id: 'Owner.run' });
	assert.equal(linked.declaration.signature.result, 'void');
	assert.equal(await readArticle(release, id.name, { path: [], id: 'Owner.hidden' }), undefined);
	assert.equal(await readArticle(release, id.name, { path: [], id: 'Owner.private' }), undefined);
	const ids = ['Owner.run', 'missing', 'Owner.hidden', 'Owner', 'Owner.private', 'Owner.protected', 'Owner.run'];
	const rows = await getPreviewRows(release, ids);
	assert.deepEqual(
		rows.map((row) => row?.id),
		['Owner.run', undefined, undefined, 'Owner', undefined, undefined, 'Owner.run'],
	);
	assert.deepEqual(rows[0].signature, { text: 'run(): void' });
	assert.deepEqual(rows[0].source, { start: [4, 1] });
});

test('type expansion stops before rendering a truncated interface', async (context) => {
	const db = await sqlite(':memory:');
	context.after(() => db.close());
	const id = { name: 'oversized', ecosystem: 'npm', version: '1.0.0' };
	const owner = {
		...shared,
		id: 'Large',
		name: 'Large',
		kind: 'interface',
		path: ['Large'],
		signature: { text: 'interface Large' },
	};
	const methods = Array.from({ length: 2_048 }, (_, index) => method(owner.id, 'method' + index));
	const symbols = [owner, ...methods];
	await db.save({ format_version: 1, packages: [{ id, language: 'typescript', symbols, exports: [] }] });
	await assert.rejects(storedTypeView(releaseQuery(db, id), owner.id, { mode: 'expand', depth: 2 }), /exceeds 2,048/);
});

test('load matching overrides across base classes in one set, even on a cyclic hierarchy', async (context) => {
	const db = await sqlite(':memory:');
	context.after(() => db.close());
	const owner = classSymbol('Leaf', 'Base');
	const symbols = [
		owner,
		classSymbol('Base', 'Middle'),
		classSymbol('Middle', 'Root'),
		classSymbol('Root', 'Leaf'),
		method('Leaf', 'run'),
		method('Leaf', 'stop'),
		method('Middle', 'run'),
		method('Root', 'stop'),
		method('Root', 'unrelated'),
	];
	const id = { name: 'overrides', ecosystem: 'npm', version: '1.0.0' };
	const exports = symbols.map(({ id, path }) => ({ path, target: { target: id } }));
	await db.save({ format_version: 1, packages: [{ id, language: 'typescript', symbols, exports }] });
	const members = await getMembers(releaseQuery(db, id), owner);
	assert.deepEqual(members.map((item) => item.id).sort(), [
		'Base',
		'Leaf.run',
		'Leaf.stop',
		'Middle',
		'Middle.run',
		'Root',
		'Root.stop',
	]);
});
