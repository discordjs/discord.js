import assert from 'node:assert/strict';
import test from 'node:test';
import { Package, select } from '@graindoc/aql';
import { sqlite } from '@graindoc/client/sqlite';
import { getMembers, getPreviewRows } from '../src/members.ts';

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
		{ ...method('Owner', 'run'), release: 'internal' },
		{ ...method('Owner', 'hidden'), hidden: true },
		{ ...method('Owner', 'private'), visibility: 'private' },
	];
	await db.save({ format_version: 1, packages: [{ id, language: 'typescript', symbols, exports: [] }] });
	const rows = await getPreviewRows(db, select(Package), [
		'Owner.run',
		'missing',
		'Owner.hidden',
		'Owner',
		'Owner.private',
		'Owner.run',
	]);
	assert.deepEqual(
		rows.map((row) => row?.id),
		['Owner.run', undefined, undefined, 'Owner', undefined, 'Owner.run'],
	);
	assert.deepEqual(rows[0].signature, { text: 'run(): void' });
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
	const members = await getMembers(db, select(Package), owner);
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
