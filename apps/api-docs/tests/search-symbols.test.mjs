import assert from 'node:assert/strict';
import test from 'node:test';
import { searchOptions, searchSymbols } from '../src/components/search/search-symbols.ts';

function declaration(label, options = {}) {
	const path = label.split('.');
	return { id: label, name: path.at(-1), path, visibility: 'public', kind: 'class', ...options };
}

test('search ranks exact paths, member names, prefixes and substrings in order', () => {
	const declarations = ['BaseClient', 'ClientOptions', 'Guild.client', 'Client'].map((name) => declaration(name));
	const symbols = searchOptions(declarations);
	assert.deepEqual(
		searchSymbols(symbols, ' CLIENT ').map((match) => match.label),
		['Client', 'Guild.client', 'ClientOptions', 'BaseClient'],
	);
});

test('empty search lists public top-level declarations and excludes type parameters', () => {
	const declarations = [
		declaration('Client'),
		declaration('Client.login', { parent: 'Client' }),
		declaration('T', { kind: 'type-parameter' }),
	];
	const symbols = searchOptions(declarations);
	assert.deepEqual(
		searchSymbols(symbols, '').map((match) => match.label),
		['Client'],
	);
	assert.deepEqual(
		searchSymbols(symbols, 'login').map((match) => match.label),
		['Client.login'],
	);
});
