import { strictEqual } from 'node:assert/strict';
import { test } from 'node:test';
import { resolveGuildTemplateCode } from '../src/util/DataResolver.js';

test('resolveGuildTemplateCode extracts the code from a discord.new URL', async () => {
  strictEqual(await resolveGuildTemplateCode('https://discord.new/abc'), 'abc');
});
