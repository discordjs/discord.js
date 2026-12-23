/* eslint-disable no-template-curly-in-string */
import { describe, test, expect, vitest } from 'vitest';
import {
	applicationDirectory,
	chatInputApplicationCommandMention,
	blockQuote,
	bold,
	channelLink,
	channelMention,
	codeBlock,
	Faces,
	formatEmoji,
	gameProfileMention,
	heading,
	HeadingLevel,
	hideLinkEmbed,
	hyperlink,
	inlineCode,
	italic,
	linkedRoleMention,
	messageLink,
	orderedList,
	quote,
	roleMention,
	spoiler,
	strikethrough,
	subtext,
	time,
	TimestampStyles,
	underline,
	unorderedList,
	userMention,
	email,
	phoneNumber,
} from '../src/index.js';

describe('Message formatters', () => {
	describe('codeBlock', () => {
		test('GIVEN "discord.js" with no language THEN returns "```\\ndiscord.js```"', () => {
			expect<'```\ndiscord.js\n```'>(codeBlock('discord.js')).toEqual('```\ndiscord.js\n```');
		});

		test('GIVEN "discord.js" with "js" as language THEN returns "```js\\ndiscord.js```"', () => {
			expect<'```js\ndiscord.js\n```'>(codeBlock('js', 'discord.js')).toEqual('```js\ndiscord.js\n```');
		});
	});

	describe('inlineCode', () => {
		test('GIVEN "discord.js" THEN returns "`discord.js`"', () => {
			expect<'`discord.js`'>(inlineCode('discord.js')).toEqual('`discord.js`');
		});
	});

	describe('italic', () => {
		test('GIVEN "discord.js" THEN returns "_discord.js_"', () => {
			expect<'_discord.js_'>(italic('discord.js')).toEqual('_discord.js_');
		});
	});

	describe('bold', () => {
		test('GIVEN "discord.js" THEN returns "**discord.js**"', () => {
			expect<'**discord.js**'>(bold('discord.js')).toEqual('**discord.js**');
		});
	});

	describe('underline', () => {
		test('GIVEN "discord.js" THEN returns "__discord.js__"', () => {
			expect<'__discord.js__'>(underline('discord.js')).toEqual('__discord.js__');
		});
	});

	describe('strikethrough', () => {
		test('GIVEN "discord.js" THEN returns "~~discord.js~~"', () => {
			expect<'~~discord.js~~'>(strikethrough('discord.js')).toEqual('~~discord.js~~');
		});
	});

	describe('quote', () => {
		test('GIVEN "discord.js" THEN returns "> discord.js"', () => {
			expect<'> discord.js'>(quote('discord.js')).toEqual('> discord.js');
		});
	});

	describe('blockQuote', () => {
		test('GIVEN "discord.js" THEN returns ">>> discord.js"', () => {
			expect<'>>> discord.js'>(blockQuote('discord.js')).toEqual('>>> discord.js');
		});
	});

	describe('hideLinkEmbed', () => {
		test('GIVEN "https://discord.js.org" THEN returns "<https://discord.js.org>"', () => {
			expect<'<https://discord.js.org>'>(hideLinkEmbed('https://discord.js.org')).toEqual('<https://discord.js.org>');
		});

		test('GIVEN new URL("https://discord.js.org") THEN returns "<https://discord.js.org>"', () => {
			expect<`<${string}>`>(hideLinkEmbed(new URL('https://discord.js.org/'))).toEqual('<https://discord.js.org/>');
		});
	});

	describe('hyperlink', () => {
		test('GIVEN content and string URL THEN returns "[content](url)"', () => {
			expect<'[discord.js](https://discord.js.org)'>(hyperlink('discord.js', 'https://discord.js.org')).toEqual(
				'[discord.js](https://discord.js.org)',
			);
		});

		test('GIVEN content and URL THEN returns "[content](url)"', () => {
			expect<`[discord.js](${string})`>(hyperlink('discord.js', new URL('https://discord.js.org'))).toEqual(
				'[discord.js](https://discord.js.org/)',
			);
		});

		test('GIVEN content, string URL, and title THEN returns "[content](url "title")"', () => {
			expect<'[discord.js](https://discord.js.org "Official Documentation")'>(
				hyperlink('discord.js', 'https://discord.js.org', 'Official Documentation'),
			).toEqual('[discord.js](https://discord.js.org "Official Documentation")');
		});

		test('GIVEN content, URL, and title THEN returns "[content](url "title")"', () => {
			expect<`[discord.js](${string} "Official Documentation")`>(
				hyperlink('discord.js', new URL('https://discord.js.org'), 'Official Documentation'),
			).toEqual('[discord.js](https://discord.js.org/ "Official Documentation")');
		});
	});

	describe('spoiler', () => {
		test('GIVEN "discord.js" THEN returns "||discord.js||"', () => {
			expect<'||discord.js||'>(spoiler('discord.js')).toEqual('||discord.js||');
		});
	});

	describe('Mentions', () => {
		describe('userMention', () => {
			test('GIVEN userId THEN returns "<@[userId]>"', () => {
				expect(userMention('139836912335716352')).toEqual('<@139836912335716352>');
			});
		});

		describe('channelMention', () => {
			test('GIVEN channelId THEN returns "<#[channelId]>"', () => {
				expect(channelMention('829924760309334087')).toEqual('<#829924760309334087>');
			});
		});

		describe('roleMention', () => {
			test('GIVEN roleId THEN returns "<&[roleId]>"', () => {
				expect(roleMention('815434166602170409')).toEqual('<@&815434166602170409>');
			});
		});

		describe('linkedRoleMention', () => {
			test('GIVEN roleId THEN returns "<id:linked-roles:[roleId]>"', () => {
				expect(linkedRoleMention('815434166602170409')).toEqual('<id:linked-roles:815434166602170409>');
			});
		});

		describe('gameProfileMention', () => {
			test('GIVEN gameId THEN returns "<@$[gameId]>"', () => {
				expect<'<@$1402418491272986635>'>(gameProfileMention('1402418491272986635')).toEqual('<@$1402418491272986635>');
			});
		});

		describe('chatInputApplicationCommandMention', () => {
			test('GIVEN commandId and commandName THEN returns "</[commandName]:[commandId]>"', () => {
				expect(chatInputApplicationCommandMention('815434166602170409', 'airhorn')).toEqual(
					'</airhorn:815434166602170409>',
				);
			});

			test('GIVEN commandId, commandName, subcommandName  THEN returns "</[commandName] [subcommandName]:[commandId]>"', () => {
				expect(chatInputApplicationCommandMention('815434166602170409', 'airhorn', 'sub')).toEqual(
					'</airhorn sub:815434166602170409>',
				);
			});

			test('GIVEN commandId, commandName, subcommandName, and subcommandGroupName, THEN returns "</[commandName] [subcommandGroupName] [subcommandName]:[commandId]>"', () => {
				expect(chatInputApplicationCommandMention('815434166602170409', 'airhorn', 'sub', 'group')).toEqual(
					'</airhorn group sub:815434166602170409>',
				);
			});
		});
	});

	describe('formatEmoji', () => {
		test('GIVEN static emojiId THEN returns "<:emoji:${emojiId}>"', () => {
			expect<`<:emoji:851461487498493952>`>(formatEmoji('851461487498493952')).toEqual('<:emoji:851461487498493952>');
		});

		test('GIVEN static emojiId WITH animated explicitly false THEN returns "<:emoji:[emojiId]>"', () => {
			expect<`<:emoji:851461487498493952>`>(formatEmoji('851461487498493952', false)).toEqual(
				'<:emoji:851461487498493952>',
			);
		});

		test('GIVEN animated emojiId THEN returns "<a:emoji:${emojiId}>"', () => {
			expect<`<a:emoji:827220205352255549>`>(formatEmoji('827220205352255549', true)).toEqual(
				'<a:emoji:827220205352255549>',
			);
		});

		test('GIVEN static id in options object THEN returns "<:emoji:${id}>"', () => {
			expect<`<:emoji:851461487498493952>`>(formatEmoji({ id: '851461487498493952' })).toEqual(
				'<:emoji:851461487498493952>',
			);
		});

		test('GIVEN static id in options object WITH animated explicitly false THEN returns "<:emoji:${id}>"', () => {
			expect<`<:emoji:851461487498493952>`>(formatEmoji({ animated: false, id: '851461487498493952' })).toEqual(
				'<:emoji:851461487498493952>',
			);
		});

		test('GIVEN animated id in options object THEN returns "<a:emoji:${id}>"', () => {
			expect<`<a:emoji:827220205352255549>`>(formatEmoji({ animated: true, id: '827220205352255549' })).toEqual(
				'<a:emoji:827220205352255549>',
			);
		});

		test('GIVEN static id and name in options object THEN returns "<:${name}:${id}>"', () => {
			expect<`<:test:851461487498493952>`>(formatEmoji({ id: '851461487498493952', name: 'test' })).toEqual(
				'<:test:851461487498493952>',
			);
		});

		test('GIVEN static id and name WITH animated explicitly false THEN returns "<:${name}:${id}>"', () => {
			expect<`<:test:851461487498493952>`>(
				formatEmoji({ animated: false, id: '851461487498493952', name: 'test' }),
			).toEqual('<:test:851461487498493952>');
		});

		test('GIVEN animated id and name THEN returns "<a:${name}:${id}>"', () => {
			expect<`<a:test:827220205352255549>`>(
				formatEmoji({ id: '827220205352255549', name: 'test', animated: true }),
			).toEqual('<a:test:827220205352255549>');
		});
	});

	describe('channelLink', () => {
		test('GIVEN channelId THEN returns "https://discord.com/channels/@me/${channelId}"', () => {
			expect<'https://discord.com/channels/@me/123456789012345678'>(channelLink('123456789012345678')).toEqual(
				'https://discord.com/channels/@me/123456789012345678',
			);
		});

		test('GIVEN channelId WITH guildId THEN returns "https://discord.com/channels/${guildId}/${channelId}"', () => {
			expect<'https://discord.com/channels/987654321987654/123456789012345678'>(
				channelLink('123456789012345678', '987654321987654'),
			).toEqual('https://discord.com/channels/987654321987654/123456789012345678');
		});
	});

	describe('messageLink', () => {
		test('GIVEN channelId AND messageId THEN returns "https://discord.com/channels/@me/${channelId}/${messageId}"', () => {
			expect<'https://discord.com/channels/@me/123456789012345678/102938475657483'>(
				messageLink('123456789012345678', '102938475657483'),
			).toEqual('https://discord.com/channels/@me/123456789012345678/102938475657483');
		});

		test('GIVEN channelId AND messageId WITH guildId THEN returns "https://discord.com/channels/${guildId}/${channelId}/${messageId}"', () => {
			expect<'https://discord.com/channels/987654321987654/123456789012345678/102938475657483'>(
				messageLink('123456789012345678', '102938475657483', '987654321987654'),
			).toEqual('https://discord.com/channels/987654321987654/123456789012345678/102938475657483');
		});
	});

	describe('heading', () => {
		test('GIVEN "discord.js" THEN returns "# discord.js"', () => {
			expect<'# discord.js'>(heading('discord.js')).toEqual('# discord.js');
		});

		test('GIVEN "discord.js" AND a heading level 2 from number THEN returns "## discord.js"', () => {
			expect<'## discord.js'>(heading('discord.js', 2)).toEqual('## discord.js');
		});

		test('GIVEN "discord.js" AND a heading level 3 from enum THEN returns "### discord.js"', () => {
			expect<'### discord.js'>(heading('discord.js', HeadingLevel.Three)).toEqual('### discord.js');
		});
	});

	describe('orderedList', () => {
		test('GIVEN ["discord.js", "discord.js 2", ["discord.js 3"]] THEN returns "1. discord.js\n1. discord.js 2\n  1. discord.js"', () => {
			expect(orderedList(['discord.js', 'discord.js 2', ['discord.js 3']])).toEqual(
				'1. discord.js\n1. discord.js 2\n  1. discord.js 3',
			);
		});

		test('GIVEN ["discord.js", "discord.js 2", ["discord.js 3"]] AND a startNumber THEN returns "${startNumber}. discord.js\n${startNumber}. discord.js 2\n  ${startNumber}. discord.js"', () => {
			expect(orderedList(['discord.js', 'discord.js 2', ['discord.js 3']], 50)).toEqual(
				'50. discord.js\n50. discord.js 2\n  50. discord.js 3',
			);
		});
	});

	describe('unorderedList', () => {
		test('GIVEN ["discord.js", "discord.js 2", ["discord.js 3"]] THEN returns "- discord.js\n- discord.js 2\n  - discord.js"', () => {
			expect(unorderedList(['discord.js', 'discord.js 2', ['discord.js 3']])).toEqual(
				'- discord.js\n- discord.js 2\n  - discord.js 3',
			);
		});
	});

	describe('subtext', () => {
		test('GIVEN "discord.js" THEN returns "-# discord.js"', () => {
			expect<'-# discord.js'>(subtext('discord.js')).toEqual('-# discord.js');
		});
	});

	describe('time', () => {
		test('GIVEN no arguments THEN returns "<t:${bigint}>"', () => {
			vitest.useFakeTimers();
			vitest.setSystemTime(1_566_424_897_579);

			expect<`<t:${bigint}>`>(time()).toEqual('<t:1566424897>');

			vitest.useRealTimers();
		});

		test('GIVEN a date THEN returns "<t:${bigint}>"', () => {
			expect<`<t:${bigint}>`>(time(new Date(1_867_424_897_579))).toEqual('<t:1867424897>');
		});

		test('GIVEN a date and a style from string THEN returns "<t:${bigint}:${style}>"', () => {
			expect<`<t:${bigint}:d>`>(time(new Date(1_867_424_897_579), 'd')).toEqual('<t:1867424897:d>');
		});

		test('GIVEN a date and a format from enum THEN returns "<t:${bigint}:${style}>"', () => {
			expect<`<t:${bigint}:R>`>(time(new Date(1_867_424_897_579), TimestampStyles.RelativeTime)).toEqual(
				'<t:1867424897:R>',
			);
		});

		test('GIVEN a date THEN returns "<t:${time}>"', () => {
			expect<'<t:1867424897>'>(time(1_867_424_897)).toEqual('<t:1867424897>');
		});

		test('GIVEN a date and a style from string THEN returns "<t:${time}:${style}>"', () => {
			expect<'<t:1867424897:d>'>(time(1_867_424_897, 'd')).toEqual('<t:1867424897:d>');
		});

		test.each([
			[TimestampStyles.ShortTime, 't'],
			[TimestampStyles.MediumTime, 'T'],
			[TimestampStyles.ShortDate, 'd'],
			[TimestampStyles.LongDate, 'D'],
			[TimestampStyles.LongDateShortTime, 'f'],
			[TimestampStyles.FullDateShortTime, 'F'],
			[TimestampStyles.ShortDateShortTime, 's'],
			[TimestampStyles.ShortDateMediumTime, 'S'],
			[TimestampStyles.RelativeTime, 'R'],
		])('GIVEN a date and style from enum THEN returns "<t:${time}:${style}>"', (style, expectedStyle) => {
			expect<`<t:1867424897:${typeof style}>`>(time(1_867_424_897, style)).toEqual(`<t:1867424897:${expectedStyle}>`);
		});

		test('GIVEN a fractional timestamp THEN returns a floored integer timestamp', () => {
			expect(time(1_867_424_897.9)).toEqual('<t:1867424897>');
			expect(time(1_867_424_897.9, 'd')).toEqual('<t:1867424897:d>');
		});

		test('GIVEN an invalid date THEN throws', () => {
			expect(() => time(new Date('not-a-date'))).toThrow(new TypeError('Invalid date.'));
		});

		test('GIVEN a non-finite timestamp THEN throws', () => {
			expect(() => time(Number.NaN)).toThrow(new TypeError('Invalid timestamp.'));
			expect(() => time(Number.POSITIVE_INFINITY)).toThrow(new TypeError('Invalid timestamp.'));
			expect(() => time(Number.NEGATIVE_INFINITY, 'd')).toThrow(new TypeError('Invalid timestamp.'));
		});
	});

	describe('applicationDirectory', () => {
		test('GIVEN application id THEN returns application directory store', () => {
			expect(applicationDirectory('123456789012345678')).toEqual(
				'https://discord.com/application-directory/123456789012345678/store',
			);
		});

		test('GIVEN application id AND SKU id THEN returns SKU within the application directory store', () => {
			expect(applicationDirectory('123456789012345678', '123456789012345678')).toEqual(
				'https://discord.com/application-directory/123456789012345678/store/123456789012345678',
			);
		});
	});

	describe('email', () => {
		test('GIVEN an email THEN returns "<[email]>"', () => {
			expect<'<test@example.com>'>(email('test@example.com')).toEqual('<test@example.com>');
		});

		test('GIVEN an email AND headers THEN returns "<[email]?[headers]>"', () => {
			expect<`<test@example.com?${string}>`>(email('test@example.com', { subject: 'Hello', body: 'World' })).toEqual(
				'<test@example.com?subject=Hello&body=World>',
			);
		});
	});

	describe('phoneNumber', () => {
		test('GIVEN a phone number with + THEN returns "<[phoneNumber]>"', () => {
			expect<'<+1234567890>'>(phoneNumber('+1234567890')).toEqual('<+1234567890>');
		});

		test('GIVEN a phone number without + THEN throws', () => {
			expect(() =>
				phoneNumber(
					// @ts-expect-error - Invalid input
					'1234567890',
				),
			).toThrow();
		});
	});

	describe('Faces', () => {
		test('GIVEN Faces.Shrug THEN returns "¯\\_(ツ)_/¯"', () => {
			expect<'¯\\_(ツ)_/¯'>(Faces.Shrug).toEqual('¯\\_(ツ)_/¯');
		});

		test('GIVEN Faces.Tableflip THEN returns "(╯°□°)╯︵ ┻━┻"', () => {
			expect<'(╯°□°)╯︵ ┻━┻'>(Faces.Tableflip).toEqual('(╯°□°)╯︵ ┻━┻');
		});

		test('GIVEN Faces.Unflip THEN returns "┬─┬ノ( º _ ºノ)"', () => {
			expect<'┬─┬ノ( º _ ºノ)'>(Faces.Unflip).toEqual('┬─┬ノ( º _ ºノ)');
		});
	});
});
