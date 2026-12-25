import {
	ApplicationCommandType,
	ApplicationIntegrationType,
	InteractionContextType,
	Locale,
	PermissionFlagsBits,
} from 'discord-api-types/v10';
import { describe, test, expect } from 'vitest';
import { MessageContextCommandBuilder } from '../../src/index.js';

const getBuilder = () => new MessageContextCommandBuilder();

describe('Context Menu Commands', () => {
	describe('ContextMenuCommandBuilder', () => {
		describe('Builder tests', () => {
			test('GIVEN empty builder THEN throw error when calling toJSON', () => {
				expect(() => getBuilder().toJSON()).toThrow();
			});

			test('GIVEN invalid name THEN throw error', () => {
				expect(() => getBuilder().setName(' ').toJSON()).toThrow();
			});

			test('GIVEN valid names THEN does not throw error', () => {
				expect(() => getBuilder().setName('hi_there').toJSON()).not.toThrow();

				expect(() => getBuilder().setName('A COMMAND').toJSON()).not.toThrow();

				// Translation: a_command
				expect(() => getBuilder().setName('o_comandă').toJSON()).not.toThrow();

				// Translation: thx (according to GTranslate)
				expect(() => getBuilder().setName('どうも').toJSON()).not.toThrow();

				expect(() => getBuilder().setName('🎉').toJSON()).not.toThrow();
				expect(() => getBuilder().setName('🫆').toJSON()).not.toThrow();
				expect(() => getBuilder().setName('🎉 abc').toJSON()).not.toThrow();
				expect(() => getBuilder().setName('🫆 abc').toJSON()).not.toThrow();
			});

			test('GIVEN API data with null fields THEN keeps them', () => {
				const data = {
					type: ApplicationCommandType.Message as const,
					name: 'test',
					name_localizations: null,
					default_member_permissions: null,
				};

				expect(new MessageContextCommandBuilder(data).toJSON()).toEqual(data);
			});
		});

		describe('Context menu command localizations', () => {
			const expectedSingleLocale = { [Locale.EnglishUS]: 'foobar' };
			const expectedMultipleLocales = {
				...expectedSingleLocale,
				bg: 'test',
			};

			test('GIVEN valid name localizations THEN does not throw error', () => {
				expect(() =>
					getBuilder().setName('test').setNameLocalization(Locale.EnglishUS, 'foobar').toJSON(),
				).not.toThrow();
				expect(() =>
					getBuilder()
						.setName('test')
						.setNameLocalizations({ [Locale.EnglishUS]: 'foobar' })
						.toJSON(),
				).not.toThrow();
			});

			test('GIVEN invalid name localizations THEN does throw error', () => {
				// @ts-expect-error: Invalid localization
				expect(() => getBuilder().setNameLocalization('en-U', 'foobar').toJSON()).toThrow();
				// @ts-expect-error: Invalid localization
				expect(() => getBuilder().setNameLocalizations({ 'en-U': 'foobar' }).toJSON()).toThrow();
			});

			test('GIVEN mixed case name localization with spaces THEN does not throw error', () => {
				expect(() =>
					getBuilder().setName('test').setNameLocalization(Locale.German, 'Ein Befehl').toJSON(),
				).not.toThrow();
			});

			test.each(['', ' ', 'a'.repeat(33)])('GIVEN name localization %j THEN does throw error', (localizedName) => {
				expect(() => getBuilder().setName('test').setNameLocalization(Locale.German, localizedName).toJSON()).toThrow();
			});

			test('GIVEN valid name localizations THEN valid data is stored', () => {
				expect(
					getBuilder().setName('hi').setNameLocalization(Locale.EnglishUS, 'foobar').toJSON().name_localizations,
				).toEqual(expectedSingleLocale);
				expect(
					getBuilder()
						.setName('hi')
						.setNameLocalizations({ [Locale.EnglishUS]: 'foobar', bg: 'test' })
						.toJSON().name_localizations,
				).toEqual(expectedMultipleLocales);
				expect(getBuilder().setName('hi').clearNameLocalizations().toJSON().name_localizations).toBeUndefined();
				expect(getBuilder().setName('hi').clearNameLocalization(Locale.EnglishUS).toJSON().name_localizations).toEqual({
					[Locale.EnglishUS]: undefined,
				});
			});
		});

		describe('permissions', () => {
			test('GIVEN valid permission string THEN does not throw error', () => {
				expect(() => getBuilder().setName('test').setDefaultMemberPermissions('1').toJSON()).not.toThrow();
			});

			test('GIVEN valid permission bitfield THEN does not throw error', () => {
				expect(() =>
					getBuilder()
						.setName('test')
						.setDefaultMemberPermissions(PermissionFlagsBits.AddReactions | PermissionFlagsBits.AttachFiles)
						.toJSON(),
				).not.toThrow();
			});

			test('GIVEN invalid inputs THEN does throw error', () => {
				expect(() => getBuilder().setName('hi').setDefaultMemberPermissions('1.1').toJSON()).toThrow();

				expect(() => getBuilder().setName('hi').setDefaultMemberPermissions(1.1).toJSON()).toThrow();
			});
		});

		describe('contexts', () => {
			test('GIVEN a builder with valid contexts THEN does not throw an error', () => {
				expect(() =>
					getBuilder()
						.setName('test')
						.setContexts([InteractionContextType.Guild, InteractionContextType.BotDM])
						.toJSON(),
				).not.toThrow();

				expect(() =>
					getBuilder().setName('test').setContexts(InteractionContextType.Guild, InteractionContextType.BotDM).toJSON(),
				).not.toThrow();
			});

			test('GIVEN a builder with invalid contexts THEN does throw an error', () => {
				// @ts-expect-error: Invalid contexts
				expect(() => getBuilder().setName('hi').setContexts(999).toJSON()).toThrow();

				// @ts-expect-error: Invalid contexts
				expect(() => getBuilder().setName('hi').setContexts([999, 998]).toJSON()).toThrow();
			});
		});

		describe('integration types', () => {
			test('GIVEN a builder with valid integration types THEN does not throw an error', () => {
				expect(() =>
					getBuilder()
						.setName('test')
						.setIntegrationTypes([ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall])
						.toJSON(),
				).not.toThrow();

				expect(() =>
					getBuilder()
						.setName('test')
						.setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
						.toJSON(),
				).not.toThrow();
			});

			test('GIVEN a builder with invalid integration types THEN does throw an error', () => {
				// @ts-expect-error: Invalid integration types
				expect(() => getBuilder().setName('hi').setIntegrationTypes(999).toJSON()).toThrow();

				// @ts-expect-error: Invalid integration types
				expect(() => getBuilder().setName('hi').setIntegrationTypes([999, 998]).toJSON()).toThrow();
			});
		});
	});
});
