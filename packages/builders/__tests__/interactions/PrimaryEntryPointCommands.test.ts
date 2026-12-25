import {
	ApplicationCommandType,
	ApplicationIntegrationType,
	EntryPointCommandHandlerType,
	InteractionContextType,
	Locale,
	PermissionFlagsBits,
	type RESTPostAPIPrimaryEntryPointApplicationCommandJSONBody,
} from 'discord-api-types/v10';
import { describe, test, expect } from 'vitest';
import { PrimaryEntryPointCommandBuilder } from '../../src/index.js';

const getBuilder = () => new PrimaryEntryPointCommandBuilder();
const getNamedBuilder = () => getBuilder().setName('launch').setDescription('Launch Racing with Friends');

const fullCommand = {
	type: ApplicationCommandType.PrimaryEntryPoint,
	name: 'launch',
	name_localizations: { [Locale.German]: 'starten' },
	description: 'Launch Racing with Friends',
	description_localizations: { [Locale.German]: 'Starte Racing with Friends' },
	handler: EntryPointCommandHandlerType.DiscordLaunchActivity,
	contexts: [InteractionContextType.Guild, InteractionContextType.BotDM],
	integration_types: [ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall],
	default_member_permissions: PermissionFlagsBits.UseEmbeddedActivities.toString(),
	nsfw: true,
} satisfies RESTPostAPIPrimaryEntryPointApplicationCommandJSONBody;

describe('Primary Entry Point Commands', () => {
	test('GIVEN a builder using every setter THEN returns valid data', () => {
		expect(
			getNamedBuilder()
				.setNameLocalizations(fullCommand.name_localizations)
				.setDescriptionLocalizations(fullCommand.description_localizations)
				.setHandler(fullCommand.handler)
				.setContexts(fullCommand.contexts)
				.setIntegrationTypes(fullCommand.integration_types)
				.setDefaultMemberPermissions(PermissionFlagsBits.UseEmbeddedActivities)
				.setNSFW()
				.toJSON(),
		).toEqual(fullCommand);
	});

	test('GIVEN existing API data THEN returns valid data without mutating the input', () => {
		const data = structuredClone(fullCommand);

		expect(new PrimaryEntryPointCommandBuilder(data).toJSON()).toEqual(fullCommand);
		new PrimaryEntryPointCommandBuilder(data).setNameLocalization(Locale.German, 'los');
		expect(data).toEqual(fullCommand);
	});

	test('GIVEN API data with null fields THEN keeps them', () => {
		const data = {
			...fullCommand,
			name_localizations: null,
			description_localizations: null,
			default_member_permissions: null,
		};

		expect(new PrimaryEntryPointCommandBuilder(data).toJSON()).toEqual(data);
	});

	test.each(['Launch', 'Play now', 'どうも', 'a'.repeat(32)])(
		'GIVEN valid name %j THEN does not throw error',
		(name) => {
			expect(() => getNamedBuilder().setName(name).toJSON()).not.toThrow();
		},
	);

	test.each(['', ' ', 'a'.repeat(33)])('GIVEN invalid name %j THEN throws error', (name) => {
		expect(() => getNamedBuilder().setName(name).toJSON()).toThrow();
	});

	test('GIVEN no name THEN throws error', () => {
		expect(() => getBuilder().setDescription('Launch Racing with Friends').toJSON()).toThrow();
	});

	test.each(['', 'a'.repeat(101)])('GIVEN invalid description %j THEN throws error', (description) => {
		expect(() => getNamedBuilder().setDescription(description).toJSON()).toThrow();
	});

	test.each(['', ' ', 'a'.repeat(33)])('GIVEN invalid name localization %j THEN throws error', (localizedName) => {
		expect(() => getNamedBuilder().setNameLocalization(Locale.German, localizedName).toJSON()).toThrow();
	});

	test.each(['', 'a'.repeat(101)])(
		'GIVEN invalid description localization %j THEN throws error',
		(localizedDescription) => {
			expect(() =>
				getNamedBuilder().setDescriptionLocalization(Locale.German, localizedDescription).toJSON(),
			).toThrow();
		},
	);

	test('GIVEN no description THEN returns valid data', () => {
		expect(getBuilder().setName('launch').toJSON()).toEqual({
			type: ApplicationCommandType.PrimaryEntryPoint,
			name: 'launch',
		});
	});

	test.each([EntryPointCommandHandlerType.AppHandler, EntryPointCommandHandlerType.DiscordLaunchActivity])(
		'GIVEN valid handler %i THEN returns the handler',
		(handler) => {
			expect(getNamedBuilder().setHandler(handler).toJSON().handler).toBe(handler);
		},
	);

	test('GIVEN no handler or a cleared handler THEN does not default to one', () => {
		expect(getNamedBuilder().toJSON().handler).toBeUndefined();
		expect(
			getNamedBuilder().setHandler(EntryPointCommandHandlerType.AppHandler).clearHandler().toJSON().handler,
		).toBeUndefined();
	});

	test.each([0, 3, 'AppHandler'])('GIVEN invalid handler %j THEN throws error', (handler) => {
		// @ts-expect-error: Invalid handler
		expect(() => getNamedBuilder().setHandler(handler).toJSON()).toThrow();
	});
});
