import { describe, test, expect } from 'vitest';
import {
	escapeCodeBlock,
	escapeInlineCode,
	escapeItalic,
	escapeBold,
	escapeUnderline,
	escapeStrikethrough,
	escapeMaskedLink,
	escapeSpoiler,
	escapeHeading,
	escapeSubtext,
	escapeBulletedList,
	escapeNumberedList,
	escapeMarkdown,
	escapeQuote,
	escapeBlockQuote,
} from '../src/index.js';

const testString = "> `_Behold!_`\n||___~~***```js\n`use strict`;\nrequire('discord.js');```***~~___||";
const testStringForums =
	'# Title\n## Subtitle\n### Subsubtitle\n- Bullet list\n - # Title with bullet\n * Subbullet\n1. Number list\n 1. Sub number list';
const testURLs = [
	'https://example.com/name_wow',
	'https://example.com/name__wow',
	'https://example.com/name_with_underscores',
	'https://example.com/name__with__underscores',
	'https://example.com/name_with_underscores_and__double__underscores',
	'https://*.example.com/globbed/*',
	'https://example.com/*before*/>/*after*',
];
const testEmojis = [
	'<:wave:123456789012345678>',
	'<a:wave:123456789012345678>',
	'<:Frost_ed__Wreath:1053399941210443826>',
	'<a:__Frost_ed___:1053399941210443826>',
];

describe('Markdown escapers', () => {
	describe('escapeCodeblock', () => {
		test('shared', () => {
			expect(escapeCodeBlock(testString)).toEqual(
				"> `_Behold!_`\n||___~~***\\`\\`\\`js\n`use strict`;\nrequire('discord.js');\\`\\`\\`***~~___||",
			);
		});

		test('basic', () => {
			expect(escapeCodeBlock('```test```')).toEqual('\\`\\`\\`test\\`\\`\\`');
		});
	});

	describe('escapeInlineCode', () => {
		test('shared', () => {
			expect(escapeInlineCode(testString)).toEqual(
				"> \\`_Behold!_\\`\n||___~~***```js\n\\`use strict\\`;\nrequire('discord.js');```***~~___||",
			);
		});

		test('basic', () => {
			expect(escapeInlineCode('`test`')).toEqual('\\`test\\`');
		});
	});

	describe('escapeBold', () => {
		test('shared', () => {
			expect(escapeBold(testString)).toEqual(
				"> `_Behold!_`\n||___~~*\\*\\*```js\n`use strict`;\nrequire('discord.js');```\\*\\**~~___||",
			);
		});

		test('basic', () => {
			expect(escapeBold('**test**')).toEqual('\\*\\*test\\*\\*');
		});
	});

	describe('escapeItalic', () => {
		test('shared', () => {
			expect(escapeItalic(testString)).toEqual(
				"> `\\_Behold!\\_`\n||\\___~~\\***```js\n`use strict`;\nrequire('discord.js');```**\\*~~__\\_||",
			);
		});

		test('basic (_)', () => {
			expect(escapeItalic('_test_')).toEqual('\\_test\\_');
		});

		test('basic (*)', () => {
			expect(escapeItalic('*test*')).toEqual('\\*test\\*');
		});

		test('emoji', () => {
			const testOne = 'This is a test with _emojis_ <:Frost_ed_Wreath:1053399941210443826> and **bold text**.';
			expect(escapeItalic(testOne)).toEqual(
				'This is a test with \\_emojis\\_ <:Frost_ed_Wreath:1053399941210443826> and **bold text**.',
			);
		});

		test('after-emoji', () => {
			for (const emoji of testEmojis) {
				expect(escapeItalic(`${emoji} _hi_ ${emoji}_hi_ ${emoji}`)).toBe(`${emoji} \\_hi\\_ ${emoji}\\_hi\\_ ${emoji}`);
			}
		});

		test('incomplete emoji', () => {
			expect(escapeItalic('<:_hi_ <a:_hi_:')).toBe('<:\\_hi\\_ <a:\\_hi\\_:');
		});

		test('url', () => {
			for (const url of testURLs) expect(escapeItalic(url)).toBe(url);
		});

		test('after-url', () => {
			const url = '<https://example.com>';
			for (const [input, output] of [
				['*hi*', '\\*hi\\*'],
				['_hi_', '\\_hi\\_'],
			]) {
				expect(escapeItalic(url + input)).toBe(url + output);
			}
		});

		test('url with embed suppressed', () => {
			for (const url of testURLs.slice(0, 5)) expect(escapeItalic(`<${url}>`)).toBe(`<${url}>`);
		});
	});

	describe('escapeUnderline', () => {
		test('shared', () => {
			expect(escapeUnderline(testString)).toEqual(
				"> `_Behold!_`\n||_\\_\\_~~***```js\n`use strict`;\nrequire('discord.js');```***~~\\_\\__||",
			);
		});

		test('basic', () => {
			expect(escapeUnderline('__test__')).toEqual('\\_\\_test\\_\\_');
		});

		test('emoji', () => {
			const testTwo = 'This is a test with __emojis__ <:Frost__ed__Wreath:1053399939654352978> and **bold text**.';
			expect(escapeUnderline(testTwo)).toBe(
				'This is a test with \\_\\_emojis\\_\\_ <:Frost__ed__Wreath:1053399939654352978> and **bold text**.',
			);
		});

		test('after-emoji', () => {
			for (const emoji of testEmojis) {
				expect(escapeUnderline(`${emoji} __hi__ ${emoji}__hi__ ${emoji}`)).toBe(
					`${emoji} \\_\\_hi\\_\\_ ${emoji}\\_\\_hi\\_\\_ ${emoji}`,
				);
			}
		});

		test('incomplete emoji', () => {
			expect(escapeUnderline('<:__hi__ <a:__hi__:')).toBe('<:\\_\\_hi\\_\\_ <a:\\_\\_hi\\_\\_:');
		});

		test('url', () => {
			for (const url of testURLs) expect(escapeUnderline(url)).toBe(url);
		});
	});

	describe('escapeStrikethrough', () => {
		test('shared', () => {
			expect(escapeStrikethrough(testString)).toEqual(
				"> `_Behold!_`\n||___\\~\\~***```js\n`use strict`;\nrequire('discord.js');```***\\~\\~___||",
			);
		});

		test('basic', () => {
			expect(escapeStrikethrough('~~test~~')).toEqual('\\~\\~test\\~\\~');
		});
	});

	describe('escapeSpoiler', () => {
		test('shared', () => {
			expect(escapeSpoiler(testString)).toEqual(
				"> `_Behold!_`\n\\|\\|___~~***```js\n`use strict`;\nrequire('discord.js');```***~~___\\|\\|",
			);
		});

		test('basic', () => {
			expect(escapeSpoiler('||test||')).toEqual('\\|\\|test\\|\\|');
		});
	});

	describe('escapeHeading', () => {
		test('shared', () => {
			expect(escapeHeading(testStringForums)).toEqual(
				'\\# Title\n\\## Subtitle\n\\### Subsubtitle\n- Bullet list\n - \\# Title with bullet\n * Subbullet\n1. Number list\n 1. Sub number list',
			);
		});

		test('basic', () => {
			expect(escapeHeading('# test')).toEqual('\\# test');
		});
	});

	describe('escapeSubtext', () => {
		test('basic', () => {
			expect(escapeSubtext('-# test')).toEqual('\\-# test');
		});

		test('multiple lines', () => {
			expect(escapeSubtext('-# first\ntext\n-# second')).toEqual('\\-# first\ntext\n\\-# second');
		});

		test('inside a bulleted list', () => {
			expect(escapeSubtext('- -# test')).toEqual('- \\-# test');
		});

		test('not at the start of a line or without a space', () => {
			expect(escapeSubtext('a -# test\n-#test')).toEqual('a -# test\n-#test');
		});

		test('escapeMarkdown', () => {
			expect(escapeMarkdown('-# test')).toEqual('\\-# test');
			expect(escapeMarkdown('-# test', { subtext: false })).toEqual('-# test');
			expect(escapeMarkdown('-# test', { codeBlockContent: false, subtext: false })).toEqual('-# test');
			expect(escapeMarkdown('-# test', { inlineCodeContent: false, subtext: false })).toEqual('-# test');
		});
	});

	describe('escapeBulletedList', () => {
		test('shared', () => {
			expect(escapeBulletedList(testStringForums)).toEqual(
				'# Title\n## Subtitle\n### Subsubtitle\n\\- Bullet list\n \\- # Title with bullet\n \\* Subbullet\n1. Number list\n 1. Sub number list',
			);
		});

		test('basic', () => {
			expect(escapeBulletedList('- test')).toEqual('\\- test');
		});
	});

	describe('escapeNumberedList', () => {
		test('shared', () => {
			expect(escapeNumberedList(testStringForums)).toEqual(
				'# Title\n## Subtitle\n### Subsubtitle\n- Bullet list\n - # Title with bullet\n * Subbullet\n1\\. Number list\n 1\\. Sub number list',
			);
		});

		test('basic', () => {
			expect(escapeNumberedList('1. test')).toEqual('1\\. test');
		});
	});

	describe('escapeMaskedLink', () => {
		test('basic', () => {
			expect(escapeMaskedLink('[test](https://discord.js.org)')).toEqual('\\[test](https://discord.js.org)');
		});

		test.each([
			[
				'[one](https://discord.js.org) [two](https://discord.js.org)',
				'\\[one](https://discord.js.org) \\[two](https://discord.js.org)',
			],
			['[one] [two](https://discord.js.org)', '\\[one] \\[two](https://discord.js.org)'],
			['\\[one](https://discord.js.org)', '\\[one](https://discord.js.org)'],
			['\\\\[one](https://discord.js.org)', '\\\\\\[one](https://discord.js.org)'],
		])('every link on a line: %s', (text, escaped) => {
			expect(escapeMaskedLink(text)).toEqual(escaped);
		});

		test('nested brackets', () => {
			expect(escapeMaskedLink('[a [b] c](https://discord.js.org)')).toEqual('\\[a \\[b] c](https://discord.js.org)');
		});

		test.each([
			['unfinished links', '[a]('.repeat(1_000), '\\[a]('.repeat(1_000)],
			['brackets', `${'['.repeat(4_000)}a](url)`, `${'\\['.repeat(4_000)}a](url)`],
		])('long input with many %s', (_, text, escaped) => {
			expect(escapeMaskedLink(text)).toEqual(escaped);
		});
	});

	describe('escapeQuote', () => {
		test('basic', () => {
			expect(escapeQuote('> yeet')).toEqual('\\> yeet');
			expect(escapeQuote('>  test')).toEqual('\\>  test');
			expect(escapeQuote(' > leading spaces')).toEqual(' \\> leading spaces');
		});

		test('not quotes', () => {
			expect(escapeQuote('>')).toEqual('>');
			expect(escapeQuote('>test')).toEqual('>test');
			expect(escapeQuote('>> test')).toEqual('>> test');
			expect(escapeQuote('not a > quote')).toEqual('not a > quote');
			expect(escapeQuote('>>> yeet')).toEqual('>>> yeet');
		});

		test('multiple lines', () => {
			const input = `> quote
not a quote
 > another quote
>> not a quote`;

			const expectedOutput = `\\> quote
not a quote
 \\> another quote
>> not a quote`;
			expect(escapeQuote(input)).toEqual(expectedOutput);
		});
	});

	describe('escapeBlockQuote', () => {
		test('basic', () => {
			expect(escapeBlockQuote('>>> block quote')).toEqual('\\>>> block quote');
			expect(escapeBlockQuote('   >>> leading spaces')).toEqual('   \\>>> leading spaces');
		});

		test('not block quotes', () => {
			expect(escapeBlockQuote('>>>')).toEqual('>>>');
			expect(escapeBlockQuote('>>>not block quote')).toEqual('>>>not block quote');
			expect(escapeBlockQuote('>> not block quote')).toEqual('>> not block quote');
			expect(escapeBlockQuote('not a block >>> quote')).toEqual('not a block >>> quote');
			expect(escapeBlockQuote('> yeet')).toEqual('> yeet');
		});

		test('multiple lines', () => {
			const input = `>>> block quote
part of it

	 >>> another one

  >>>this is not`;

			const expectedOutput = `\\>>> block quote
part of it

	 \\>>> another one

  >>>this is not`;
			expect(escapeBlockQuote(input)).toEqual(expectedOutput);
		});
	});

	describe('escapeMarkdown', () => {
		test('shared', () => {
			expect(escapeMarkdown(testString)).toEqual(
				"\\> \\`\\_Behold!\\_\\`\n\\|\\|\\_\\_\\_\\~\\~\\*\\*\\*\\`\\`\\`js\n\\`use strict\\`;\nrequire('discord.js');\\`\\`\\`\\*\\*\\*\\~\\~\\_\\_\\_\\|\\|",
			);
		});

		test('after-emoji', () => {
			for (const emoji of testEmojis) {
				expect(escapeMarkdown(`${emoji} _u_ ${emoji} __v__ ___w___ *x* ${emoji}`)).toBe(
					`${emoji} \\_u\\_ ${emoji} \\_\\_v\\_\\_ \\_\\_\\_w\\_\\_\\_ \\*x\\* ${emoji}`,
				);
			}
		});

		test('no codeBlock', () => {
			expect(escapeMarkdown(testString, { codeBlock: false })).toEqual(
				"\\> \\`\\_Behold!\\_\\`\n\\|\\|\\_\\_\\_\\~\\~\\*\\*\\*```js\n\\`use strict\\`;\nrequire('discord.js');```\\*\\*\\*\\~\\~\\_\\_\\_\\|\\|",
			);
		});

		test('no inlineCode', () => {
			expect(escapeMarkdown(testString, { inlineCode: false })).toEqual(
				"\\> `\\_Behold!\\_`\n\\|\\|\\_\\_\\_\\~\\~\\*\\*\\*\\`\\`\\`js\n`use strict`;\nrequire('discord.js');\\`\\`\\`\\*\\*\\*\\~\\~\\_\\_\\_\\|\\|",
			);
		});

		test('no bold', () => {
			expect(escapeMarkdown(testString, { bold: false })).toEqual(
				"\\> \\`\\_Behold!\\_\\`\n\\|\\|\\_\\_\\_\\~\\~\\***\\`\\`\\`js\n\\`use strict\\`;\nrequire('discord.js');\\`\\`\\`**\\*\\~\\~\\_\\_\\_\\|\\|",
			);
		});

		test('no italic', () => {
			expect(escapeMarkdown(testString, { italic: false })).toEqual(
				"\\> \\`_Behold!_\\`\n\\|\\|_\\_\\_\\~\\~*\\*\\*\\`\\`\\`js\n\\`use strict\\`;\nrequire('discord.js');\\`\\`\\`\\*\\**\\~\\~\\_\\__\\|\\|",
			);
		});

		test('no underline', () => {
			expect(escapeMarkdown(testString, { underline: false })).toEqual(
				"\\> \\`\\_Behold!\\_\\`\n\\|\\|\\___\\~\\~\\*\\*\\*\\`\\`\\`js\n\\`use strict\\`;\nrequire('discord.js');\\`\\`\\`\\*\\*\\*\\~\\~__\\_\\|\\|",
			);
		});

		test('no strikethrough', () => {
			expect(escapeMarkdown(testString, { strikethrough: false })).toEqual(
				"\\> \\`\\_Behold!\\_\\`\n\\|\\|\\_\\_\\_~~\\*\\*\\*\\`\\`\\`js\n\\`use strict\\`;\nrequire('discord.js');\\`\\`\\`\\*\\*\\*~~\\_\\_\\_\\|\\|",
			);
		});

		test('no spoiler', () => {
			expect(escapeMarkdown(testString, { spoiler: false })).toEqual(
				"\\> \\`\\_Behold!\\_\\`\n||\\_\\_\\_\\~\\~\\*\\*\\*\\`\\`\\`js\n\\`use strict\\`;\nrequire('discord.js');\\`\\`\\`\\*\\*\\*\\~\\~\\_\\_\\_||",
			);
		});

		test('no quote', () => {
			expect(escapeMarkdown(testString, { quote: false })).toEqual(
				"> \\`\\_Behold!\\_\\`\n\\|\\|\\_\\_\\_\\~\\~\\*\\*\\*\\`\\`\\`js\n\\`use strict\\`;\nrequire('discord.js');\\`\\`\\`\\*\\*\\*\\~\\~\\_\\_\\_\\|\\|",
			);
		});

		describe('block quotes', () => {
			test('blockQuote', () => {
				const testStringWithBlockQuote = `>>${testString}`;
				expect(escapeMarkdown(testStringWithBlockQuote)).toEqual(
					"\\>>> \\`\\_Behold!\\_\\`\n\\|\\|\\_\\_\\_\\~\\~\\*\\*\\*\\`\\`\\`js\n\\`use strict\\`;\nrequire('discord.js');\\`\\`\\`\\*\\*\\*\\~\\~\\_\\_\\_\\|\\|",
				);
			});

			test('no blockQuote', () => {
				const testStringWithBlockQuote = `>>${testString}`;
				expect(escapeMarkdown(testStringWithBlockQuote, { blockQuote: false })).toEqual(
					">>> \\`\\_Behold!\\_\\`\n\\|\\|\\_\\_\\_\\~\\~\\*\\*\\*\\`\\`\\`js\n\\`use strict\\`;\nrequire('discord.js');\\`\\`\\`\\*\\*\\*\\~\\~\\_\\_\\_\\|\\|",
				);
			});
		});

		describe('code content', () => {
			test('no code block content', () => {
				expect(escapeMarkdown(testString, { codeBlockContent: false })).toEqual(
					"\\> \\`\\_Behold!\\_\\`\n\\|\\|\\_\\_\\_\\~\\~\\*\\*\\*\\`\\`\\`js\n`use strict`;\nrequire('discord.js');\\`\\`\\`\\*\\*\\*\\~\\~\\_\\_\\_\\|\\|",
				);
			});

			test('no inline code content', () => {
				expect(escapeMarkdown(testString, { inlineCodeContent: false })).toEqual(
					"\\> \\`_Behold!_\\`\n\\|\\|\\_\\_\\_\\~\\~\\*\\*\\*\\`\\`\\`js\n\\`use strict\\`;\nrequire('discord.js');\\`\\`\\`\\*\\*\\*\\~\\~\\_\\_\\_\\|\\|",
				);
			});

			test('neither inline code or code block content', () => {
				expect(escapeMarkdown(testString, { inlineCodeContent: false, codeBlockContent: false })).toEqual(
					"\\> \\`_Behold!_\\`\n\\|\\|\\_\\_\\_\\~\\~\\*\\*\\*\\`\\`\\`js\n`use strict`;\nrequire('discord.js');\\`\\`\\`\\*\\*\\*\\~\\~\\_\\_\\_\\|\\|",
				);
			});

			test('neither code blocks or code block content', () => {
				expect(escapeMarkdown(testString, { codeBlock: false, codeBlockContent: false })).toEqual(
					"\\> \\`\\_Behold!\\_\\`\n\\|\\|\\_\\_\\_\\~\\~\\*\\*\\*```js\n`use strict`;\nrequire('discord.js');```\\*\\*\\*\\~\\~\\_\\_\\_\\|\\|",
				);
			});

			test('neither inline code or inline code content', () => {
				expect(escapeMarkdown(testString, { inlineCode: false, inlineCodeContent: false })).toEqual(
					"\\> `_Behold!_`\n\\|\\|\\_\\_\\_\\~\\~\\*\\*\\*\\`\\`\\`js\n`use strict`;\nrequire('discord.js');\\`\\`\\`\\*\\*\\*\\~\\~\\_\\_\\_\\|\\|",
				);
			});

			test('edge-case odd number of fences with no code block content', () => {
				expect(
					escapeMarkdown('**foo** ```**bar**``` **fizz** ``` **buzz**', {
						codeBlock: false,
						codeBlockContent: false,
					}),
				).toEqual('\\*\\*foo\\*\\* ```**bar**``` \\*\\*fizz\\*\\* ``` \\*\\*buzz\\*\\*');
			});

			test('edge-case odd number of backticks with no inline code content', () => {
				expect(
					escapeMarkdown('**foo** `**bar**` **fizz** ` **buzz**', { inlineCode: false, inlineCodeContent: false }),
				).toEqual('\\*\\*foo\\*\\* `**bar**` \\*\\*fizz\\*\\* ` \\*\\*buzz\\*\\*');
			});
		});
	});
});
