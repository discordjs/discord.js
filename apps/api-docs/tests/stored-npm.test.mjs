import assert from 'node:assert/strict';
import test from 'node:test';
import { Package, select } from '@graindoc/aql';
import { createSession } from '@graindoc/client/session';
import { sqlite } from '@graindoc/client/sqlite';
import { createPackageView } from '@graindoc/crawler';
import { connect } from '@graindoc/crawler/aql';
import { findDeclaration, readArticle } from '../src/article-query.ts';
import { resolvedEntry, storageKey } from '../src/npm/stored.ts';
import { readPackage } from '../src/package-query.ts';
import { chooseDeclaration } from '../src/selection.ts';
import { createRelease } from '../src/ui/release.ts';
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
	const symbols = [
		method('other'),
		method('first', 1),
		method('second', 2),
		{ ...method('internal'), release: 'internal', path: ['Internal'] },
	];
	const exports = [
		{ path: ['Restricted'], release: 'internal', entry_point: entry, target: { target: 'other' } },
		...symbols.map(({ id, path }) => ({ path, entry_point: entry, target: { target: id } })),
		{ path: ['export=', 'alias'], entry_point: entry, target: { target: 'other' } },
		{ path: ['alias'], entry_point: { path: entry.path, conditions: ['require'] }, target: { target: 'first' } },
	];
	await db.save({ format_version: 1, packages: [{ id: pkg, language: 'typescript', symbols, exports }] });
	const session = createSession(db);
	const release = select(Package);
	const server = connect();
	context.after(() => server.close());
	const data = await readPackage(db, release);
	const byId = async (id) => symbols.find((row) => row.id === id);
	server.attach(createRelease(data, undefined, { symbol: byId }).release.view, 'pinned');

	// Run the same URL choices against stored SQLite and the crawler's server adapter.
	const cases = [
		[{}, null],
		[{ path: [], id: 'second' }, 'second'],
		[{ path: ['Restricted'] }, undefined],
		[{ id: 'other' }, 'other'],
		[{ overload: 2 }, 'second'],
		[{ id: 'stale', overload: 1 }, undefined],
		[{ id: 'first', overload: 2 }, undefined],
		[{ path: ['Missing'], id: 'first' }, undefined],
		[{ path: ['Internal'] }, undefined],
		[{ path: ['alias'] }, 'other'],
		[{ path: ['alias'], entryPoint: { ...entry, conditions: ['require'] } }, 'first'],
		[{ entryPoint: { ...entry, conditions: [] } }, undefined],
		[{ entryPoint: { ...entry, conditions: ['require'] }, id: 'other' }, undefined],
	];
	for (const reader of [db, server]) {
		for (const [options, expected] of cases) {
			const selected = { path, entryPoint: entry, ...options };
			assert.equal(await findDeclaration(reader, release, selected), expected, JSON.stringify(selected));
		}
		const article = await readArticle(reader, release, { path, entryPoint: entry, overload: 2 });
		assert.equal(article.declaration.id, 'second');
		assert.deepEqual(article.declaration.signature.excerpt_references, [link]);
	}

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
