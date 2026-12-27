import assert from 'node:assert/strict';
import test from 'node:test';
import { sqlite } from '@graindoc/client/sqlite';
import { createRelease } from '../src/ui/release.ts';
import { layoutSignature } from '../src/ui/signature-layout.ts';
import { releaseQuery } from './reader.mjs';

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
	for (const [options, expected] of cases) {
		const selected = { path, entryPoint: entry, ...options };
		const release = releaseQuery(db, pkg, selected.entryPoint);
		const result = await release.getArticle(selected);
		assert.equal(result?.status === 'ambiguous' ? null : result?.declaration.id, expected, JSON.stringify(selected));
	}
	const article = await releaseQuery(db, pkg, entry).getArticle({ path, entryPoint: entry, overload: 2 });
	assert.equal(article.declaration.id, 'second');
	const { signature, documentation } = article.declaration;
	assert.deepEqual(documentation.content[0].reference, link.reference);
	assert.deepEqual(signature.excerpt_references, [link]);
	const { view } = createRelease(await releaseQuery(db, pkg).getPackageIndex(), article, {}).release;
	const expression = layoutSignature(signature.text, view.resolveSignature(signature));
	assert.deepEqual(
		expression.parts.filter((part) => part.targets.length).map((part) => part.text),
		['Client'],
	);
	assert.equal(expression.unpositioned.length, 0);
});
