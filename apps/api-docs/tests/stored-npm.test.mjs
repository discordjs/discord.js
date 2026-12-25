import assert from 'node:assert/strict';
import test from 'node:test';
import { createSession } from '@graindoc/client/session';
import { sqlite } from '@graindoc/client/sqlite';
import { createPackageView } from '@graindoc/crawler';
import { findDeclaration, resolvedEntry, storageKey, storedSource } from '../src/npm/stored.ts';
import { chooseDeclaration } from '../src/selection.ts';
import { layoutSignature } from '../src/ui/signature-layout.ts';

const pkg = { ecosystem: 'npm', name: '@demo/typed', version: '1.0.0' };
const path = ['Client', 'on'];
const entry = { path: './v10', conditions: ['node', 'import'] };
const prefix = 'on(event: "résumé 🎉", listener: (name: string, options: { once: boolean }) => void): ';
const start = Buffer.byteLength(prefix);
const link = { spelling: 'Client', span: [start, start + 6], reference: { target: 'client' } };

function method(id, overload) {
	return {
		id,
		name: 'on',
		kind: 'method',
		path,
		overload,
		visibility: 'public',
		release: 'public',
		signature: { text: prefix + 'Client;', excerpt_references: [link] },
		documentation: { summary: 'Listen', markdown: 'Listen', content: [{ kind: 'link', reference: link.reference }] },
	};
}

test('stored article queries keep separate bindings, overloads, entry conditions and missing paths', async (context) => {
	const db = await sqlite(':memory:');
	context.after(() => db.close());
	const symbols = [method('other'), method('first', 1), method('second', 2)];
	const exports = symbols.map(({ id }) => ({ path, entry_point: entry, target: { target: id } }));
	await db.save({ format_version: 1, packages: [{ id: pkg, language: 'typescript', symbols, exports }] });
	const session = createSession(db);
	const source = { id: pkg, entryPoint: entry };
	const find = (options = {}) => findDeclaration(db, source, { path, ...options });
	assert.equal(await find(), undefined);
	assert.equal(await find({ id: 'other' }), 'other');
	assert.equal(await find({ overload: 2 }), 'second');
	assert.equal(await find({ id: 'stale', overload: 1 }), undefined);
	assert.equal(await find({ id: 'first', overload: 2 }), undefined);
	assert.equal(await find({ path: ['Missing'], id: 'first' }), undefined);
	assert.equal(
		await findDeclaration(db, { ...source, entryPoint: { ...entry, conditions: ['require'] } }, { path, id: 'other' }),
		undefined,
	);

	const query = db
		.package('@demo/typed@1.0.0', entry)
		.exports.where({ path })
		.select({
			declarations: { id: true, signature: { text: true, excerpt_references: true }, documentation: { content: true } },
		});
	await session.preload(query);
	const rows = session.read(query);
	assert.deepEqual(
		rows.map((row) => row.declarations.length),
		[1, 2],
	);
	const { signature, documentation } = rows[1].declarations[0];
	assert.deepEqual(documentation.content[0].reference, link.reference);
	assert.deepEqual(signature.excerpt_references, [link]);
	const view = createPackageView({ id: pkg, language: 'typescript', symbols: [], exports: [], chunks: [] }, () => []);
	const expression = layoutSignature(signature.text, view.resolveSignature(signature));
	assert.deepEqual(
		expression.parts.filter((part) => part.targets.length).map((part) => part.text),
		['Client'],
	);
	assert.equal(expression.unpositioned.length, 0);
});

test('SQLite files use exact package, entry and normalized conditions', () => {
	assert.notEqual(
		storageKey({ id: pkg, entryPoint: { path: '.' } }),
		storageKey({ id: pkg, entryPoint: { path: '.', conditions: [] } }),
	);
	const key = storageKey({ id: pkg, entryPoint: entry });
	assert.equal(key, storageKey({ id: pkg, entryPoint: { ...entry, conditions: ['import', 'node'] } }));
	assert.notEqual(key, storageKey({ id: pkg, entryPoint: { path: './v10' } }));
	assert.notEqual(key, storageKey({ id: { ...pkg, version: '2.0.0' }, entryPoint: entry }));
	assert.notEqual(storageKey({ id: pkg }), storageKey({ id: pkg, entryPoint: { path: '.' } }));
});

test('distinguish stale selectors, alternate bindings and a single overload group', () => {
	const group = [1, 2].map((overload) => ({ id: String(overload), symbolId: 'one', kind: 'method', overload }));
	assert.equal(chooseDeclaration(group, {}).id, '1');
	assert.equal(chooseDeclaration(group, { id: 'invalid' }), undefined);
	assert.equal(chooseDeclaration(group, { kind: 'class' }), undefined);
	assert.equal(chooseDeclaration(group, { id: '2', overload: 1 }), undefined);
	assert.equal(chooseDeclaration([...group, { ...group[0], id: 'alt', symbolId: 'two' }], {}), null);
});

test('use the saved entry for omitted conditions and preserve explicit restrictions', () => {
	const saved = { entryPoint: './v10', conditions: ['import'] };
	assert.deepEqual(resolvedEntry(undefined, saved), { path: './v10', conditions: ['import'] });
	assert.deepEqual(resolvedEntry({ path: './v10' }, saved), { path: './v10', conditions: ['import'] });
	assert.deepEqual(resolvedEntry({ path: './v10', conditions: [] }, saved), { path: './v10', conditions: [] });
	assert.deepEqual(resolvedEntry({ path: './missing' }, saved), { path: './missing' });
});

test('a tab keeps its original revision when a fresh import upgrades the same ID', () => {
	const source = { id: pkg, entryPoint: { path: './v10' } };
	const data = { pkg: { metadata: { simplified: true } }, exports: [{ entryPoint: './v10', conditions: ['import'] }] };
	const original = storedSource(source, data);
	data.pkg.metadata.simplified = false;
	const upgraded = storedSource(source, data);
	assert.equal(original.file, 'basic:' + storageKey(source));
	assert.equal(upgraded.file, storageKey(source));
	assert.deepEqual(original.entryPoint, upgraded.entryPoint);
	assert.notEqual(storedSource({ id: pkg, entryPoint: entry }, data).file, upgraded.file);
});
