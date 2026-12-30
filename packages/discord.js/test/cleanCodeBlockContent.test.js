import { doesNotMatch, strictEqual } from 'node:assert/strict';
import { test } from 'node:test';
import { cleanCodeBlockContent } from '../src/index.js';

test('cleanCodeBlockContent preserves shorter runs and splits a single fence', () => {
  strictEqual(cleanCodeBlockContent('`one` ``two``'), '`one` ``two``');
  strictEqual(cleanCodeBlockContent('```js\ncode\n```'), '`\u200B``js\ncode\n`\u200B``');
});

test('cleanCodeBlockContent splits overlapping fences without changing the text', () => {
  strictEqual(cleanCodeBlockContent('````'), '``\u200B``');

  const content = 'before ```` between ````` after ``````';
  const cleaned = cleanCodeBlockContent(content);

  doesNotMatch(cleaned, /```/);
  strictEqual(cleaned.replaceAll('\u200B', ''), content);
  strictEqual(cleanCodeBlockContent(cleaned), cleaned);
});
