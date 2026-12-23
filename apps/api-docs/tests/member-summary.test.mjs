import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clientNote, toDeclaration } from '../src/reference/client-notes.ts';

test('editorial notes are scoped to the exact package release and owner', () => {
	assert.ok(clientNote('discord.js', '14.28.1', ['Client', 'emit']));
	assert.equal(clientNote('discord.js', '14.28.2', ['Client', 'emit']), undefined);
	assert.equal(clientNote('discord.js', '14.28.1', ['Other', 'emit']), undefined);
});

test('only supplies the Client introduction when discord.js has no published documentation', () => {
	const row = { name: 'Client', kind: 'class', documentation: {} };
	const client = { package: { name: 'discord.js' }, ...row };
	assert.deepEqual(toDeclaration({ package: { name: '@discordjs/rest' }, ...row }), row);
	assert.match(toDeclaration(client).documentation.summary, /Discord API/);
	assert.deepEqual(client.documentation, {});
	const published = { ...row, documentation: { markdown: 'Published description' } };
	assert.deepEqual(toDeclaration({ ...client, ...published }), published);
});
