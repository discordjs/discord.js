import { doesNotMatch, strictEqual } from 'node:assert/strict';
import { cleanCodeBlockContent } from '../src/index.js';

strictEqual(cleanCodeBlockContent('`one` ``two``'), '`one` ``two``');
strictEqual(cleanCodeBlockContent('```js\ncode\n```'), '`\u200B``js\ncode\n`\u200B``');
strictEqual(cleanCodeBlockContent('````'), '``\u200B``');

const content = 'before ```` between ````` after ``````';
const cleaned = cleanCodeBlockContent(content);

doesNotMatch(cleaned, /```/);
strictEqual(cleaned.replaceAll('\u200B', ''), content);
strictEqual(cleanCodeBlockContent(cleaned), cleaned);
