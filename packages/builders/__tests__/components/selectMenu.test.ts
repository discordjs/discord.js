import { ComponentType, type APISelectMenuComponent, type APISelectMenuOption } from 'discord-api-types/v10';
import { describe, test, expect } from 'vitest';
import {
	ChannelSelectMenuBuilder,
	MentionableSelectMenuBuilder,
	RoleSelectMenuBuilder,
	StringSelectMenuBuilder,
	StringSelectMenuOptionBuilder,
	UserSelectMenuBuilder,
} from '../../src/index.js';

const selectMenu = () => new StringSelectMenuBuilder();
const selectMenuWithId = () => new StringSelectMenuBuilder({ custom_id: 'hi' });
const selectMenuOption = () => new StringSelectMenuOptionBuilder();
const selectMenuBuilders = [
	() =>
		new StringSelectMenuBuilder().addOptions({ label: 'first', value: 'first' }, { label: 'second', value: 'second' }),
	() => new ChannelSelectMenuBuilder(),
	() => new MentionableSelectMenuBuilder(),
	() => new RoleSelectMenuBuilder(),
	() => new UserSelectMenuBuilder(),
];

const longStr = 'a'.repeat(256);
const selectMenuOptionLabelAboveLimit = 'a'.repeat(101);
const selectMenuOptionValueAboveLimit = 'a'.repeat(101);
const selectMenuOptionDescriptionAboveLimit = 'a'.repeat(101);

const selectMenuOptionData: APISelectMenuOption = {
	label: 'test',
	value: 'test',
	emoji: { name: 'test' },
	default: true,
	description: 'test',
};

const selectMenuDataWithoutOptions = {
	type: ComponentType.StringSelect,
	custom_id: 'test',
	max_values: 1,
	min_values: 1,
	disabled: true,
	placeholder: 'test',
	required: false,
} as const;

const selectMenuData: APISelectMenuComponent = {
	...selectMenuDataWithoutOptions,
	options: [selectMenuOptionData],
};

function makeStringSelectMenuWithOptions() {
	const selectMenu = new StringSelectMenuBuilder();
	selectMenu.addOptions(
		{ label: 'foo', value: 'bar' },
		{ label: 'foo2', value: 'bar2' },
		{ label: 'foo3', value: 'bar3' },
	);
	return selectMenu;
}

function mapStringSelectMenuOptionBuildersToJson(selectMenu: StringSelectMenuBuilder) {
	return selectMenu.options.map((option) => option.toJSON());
}

describe('Select Menu Components', () => {
	describe('Assertion Tests', () => {
		test('GIVEN valid inputs THEN Select Menu does not throw', () => {
			expect(() => selectMenu().setCustomId('foo').addOptions({ label: 'test', value: 'test' }).toJSON()).not.toThrow();
			expect(() =>
				selectMenuWithId().setMaxValues(10).addOptions({ label: 'test', value: 'test' }).toJSON(),
			).not.toThrow();
			expect(() =>
				selectMenuWithId()
					.setMinValues(3)
					.addOptions(
						{ label: 'test1', value: 'test1' },
						{ label: 'test2', value: 'test2' },
						{ label: 'test3', value: 'test3' },
					)
					.toJSON(),
			).not.toThrow();
			expect(() =>
				selectMenuWithId().setDisabled(true).addOptions({ label: 'test', value: 'test' }).toJSON(),
			).not.toThrow();
			expect(() =>
				selectMenuWithId().setDisabled().addOptions({ label: 'test', value: 'test' }).toJSON(),
			).not.toThrow();
			expect(() =>
				selectMenuWithId().setPlaceholder('description').addOptions({ label: 'test', value: 'test' }).toJSON(),
			).not.toThrow();
			const option = selectMenuOption()
				.setLabel('test')
				.setValue('test')
				.setDefault(true)
				.setEmoji({ name: 'test' })
				.setDescription('description');
			expect(() => selectMenuWithId().addOptions(option).toJSON()).not.toThrow();
			expect(() => selectMenuWithId().setOptions(option).toJSON()).not.toThrow();
			expect(() => selectMenuWithId().setOptions({ label: 'test', value: 'test' }).toJSON()).not.toThrow();
			expect(() => selectMenuWithId().addOptions([option]).toJSON()).not.toThrow();
			expect(() => selectMenuWithId().setOptions([option]).toJSON()).not.toThrow();
			expect(() =>
				selectMenuWithId()
					.setOptions([{ label: 'test', value: 'test' }])
					.toJSON(),
			).not.toThrow();
			expect(() =>
				selectMenuWithId()
					.addOptions({
						label: 'test',
						value: 'test',
						emoji: {
							id: '123',
							name: 'test',
							animated: true,
						},
					})
					.addOptions([
						{
							label: 'test',
							value: 'test',
							emoji: {
								id: '123',
								name: 'test',
								animated: true,
							},
						},
					])
					.toJSON(),
			).not.toThrow();

			const options = Array.from<APISelectMenuOption>({ length: 25 }).fill({ label: 'test', value: 'test' });

			expect(() =>
				selectMenuWithId()
					.addOptions(...options)
					.toJSON(),
			).not.toThrow();
			expect(() =>
				selectMenuWithId()
					.setOptions(...options)
					.toJSON(),
			).not.toThrow();
			expect(() => selectMenuWithId().addOptions(options).toJSON()).not.toThrow();
			expect(() => selectMenuWithId().setOptions(options).toJSON()).not.toThrow();

			expect(() =>
				selectMenuWithId()
					.addOptions({ label: 'test', value: 'test' })

					.addOptions(...Array.from<APISelectMenuOption>({ length: 24 }).fill({ label: 'test', value: 'test' }))
					.toJSON(),
			).not.toThrow();
			expect(() =>
				selectMenuWithId()
					.addOptions([{ label: 'test', value: 'test' }])
					.addOptions(Array.from<APISelectMenuOption>({ length: 24 }).fill({ label: 'test', value: 'test' }))
					.toJSON(),
			).not.toThrow();
		});

		test('rejects select menus when min_values exceeds max_values', () => {
			for (const createBuilder of selectMenuBuilders) {
				expect(() => createBuilder().setCustomId('test').setMinValues(2).setMaxValues(1).toJSON()).toThrow();
			}
		});

		test('allows equal and individually set select menu value bounds', () => {
			for (const createBuilder of selectMenuBuilders) {
				expect(() => createBuilder().setCustomId('test').setMinValues(2).setMaxValues(2).toJSON()).not.toThrow();
				expect(() => createBuilder().setCustomId('test').setMinValues(2).toJSON()).not.toThrow();
				expect(() => createBuilder().setCustomId('test').setMaxValues(2).toJSON()).not.toThrow();
			}
		});

		test('GIVEN invalid inputs THEN Select Menu does throw', () => {
			expect(() => selectMenu().setCustomId(longStr).toJSON()).toThrow();
			expect(() => selectMenuWithId().setMaxValues(30).toJSON()).toThrow();
			expect(() => selectMenuWithId().setMaxValues(0).addOptions({ label: 'test', value: 'test' }).toJSON()).toThrow();
			expect(() => selectMenuWithId().setMinValues(-20).toJSON()).toThrow();
			// @ts-expect-error: Invalid disabled value
			expect(() => selectMenuWithId().setDisabled(0).toJSON()).toThrow();
			expect(() => selectMenuWithId().setPlaceholder(longStr).toJSON()).toThrow();
			// @ts-expect-error: Invalid option
			expect(() => selectMenuWithId().addOptions({ label: 'test' }).toJSON()).toThrow();
			expect(() => selectMenuWithId().addOptions({ label: longStr, value: 'test' }).toJSON()).toThrow();
			expect(() => selectMenuWithId().addOptions({ value: longStr, label: 'test' }).toJSON()).toThrow();
			expect(() =>
				selectMenuWithId().addOptions({ label: 'test', value: 'test', description: longStr }).toJSON(),
			).toThrow();
			expect(() =>
				// @ts-expect-error: Invalid option
				selectMenuWithId().addOptions({ label: 'test', value: 'test', default: 100 }).toJSON(),
			).toThrow();
			// @ts-expect-error: Invalid option
			expect(() => selectMenuWithId().addOptions({ value: 'test' }).toJSON()).toThrow();
			// @ts-expect-error: Invalid option
			expect(() => selectMenuWithId().addOptions({ default: true }).toJSON()).toThrow();
			expect(() =>
				selectMenuWithId()
					// @ts-expect-error: Invalid option
					.addOptions([{ label: 'test' }])
					.toJSON(),
			).toThrow();
			expect(() =>
				selectMenuWithId()
					.addOptions([{ label: longStr, value: 'test' }])
					.toJSON(),
			).toThrow();
			expect(() =>
				selectMenuWithId()
					.addOptions([{ value: longStr, label: 'test' }])
					.toJSON(),
			).toThrow();
			expect(() =>
				selectMenuWithId()
					.addOptions([{ label: 'test', value: 'test', description: longStr }])
					.toJSON(),
			).toThrow();
			expect(() =>
				selectMenuWithId()
					// @ts-expect-error: Invalid option
					.addOptions([{ label: 'test', value: 'test', default: 100 }])
					.toJSON(),
			).toThrow();
			expect(() =>
				selectMenuWithId()
					// @ts-expect-error: Invalid option
					.addOptions([{ value: 'test' }])
					.toJSON(),
			).toThrow();
			expect(() =>
				selectMenuWithId()
					// @ts-expect-error: Invalid option
					.addOptions([{ default: true }])
					.toJSON(),
			).toThrow();

			const tooManyOptions = Array.from<APISelectMenuOption>({ length: 26 }).fill({ label: 'test', value: 'test' });

			expect(() =>
				selectMenu()
					.setOptions(...tooManyOptions)
					.toJSON(),
			).toThrow();
			expect(() => selectMenu().setOptions(tooManyOptions).toJSON()).toThrow();

			expect(() =>
				selectMenu()
					.addOptions({ label: 'test', value: 'test' })
					.addOptions(...tooManyOptions)
					.toJSON(),
			).toThrow();
			expect(() =>
				selectMenu()
					.addOptions([{ label: 'test', value: 'test' }])
					.addOptions(tooManyOptions)
					.toJSON(),
			).toThrow();

			expect(() => {
				selectMenuOption()
					.setLabel(selectMenuOptionLabelAboveLimit)
					.setValue(selectMenuOptionValueAboveLimit)
					// @ts-expect-error: Invalid default value
					.setDefault(-1)
					// @ts-expect-error: Invalid emoji
					.setEmoji({ name: 1 })
					.setDescription(selectMenuOptionDescriptionAboveLimit)
					.toJSON();
			}).toThrow();
		});

		test('GIVEN valid option types THEN does not throw', () => {
			expect(() =>
				selectMenuWithId()
					.addOptions({
						label: 'test',
						value: 'test',
					})
					.toJSON(),
			).not.toThrow();

			expect(() =>
				selectMenuWithId().addOptions(selectMenuOption().setLabel('test').setValue('test')).toJSON(),
			).not.toThrow();
		});

		test('GIVEN valid JSON input THEN valid JSON history is correct', () => {
			expect(
				new StringSelectMenuBuilder(selectMenuDataWithoutOptions)
					.addOptions(new StringSelectMenuOptionBuilder(selectMenuOptionData))
					.toJSON(),
			).toEqual(selectMenuData);
			expect(
				new StringSelectMenuBuilder(selectMenuDataWithoutOptions)
					.addOptions([new StringSelectMenuOptionBuilder(selectMenuOptionData)])
					.toJSON(),
			).toEqual(selectMenuData);
			expect(new StringSelectMenuOptionBuilder(selectMenuOptionData).toJSON()).toEqual(selectMenuOptionData);
		});

		test('GIVEN a StringSelectMenuBuilder using StringSelectMenuBuilder#spliceOptions works', () => {
			expect(
				mapStringSelectMenuOptionBuildersToJson(makeStringSelectMenuWithOptions().spliceOptions(0, 1)),
			).toStrictEqual([
				{ label: 'foo2', value: 'bar2' },
				{ label: 'foo3', value: 'bar3' },
			]);

			expect(
				mapStringSelectMenuOptionBuildersToJson(
					makeStringSelectMenuWithOptions().spliceOptions(0, 1, selectMenuOptionData),
				),
			).toStrictEqual([selectMenuOptionData, { label: 'foo2', value: 'bar2' }, { label: 'foo3', value: 'bar3' }]);

			expect(
				mapStringSelectMenuOptionBuildersToJson(
					makeStringSelectMenuWithOptions().spliceOptions(0, 3, selectMenuOptionData),
				),
			).toStrictEqual([selectMenuOptionData]);

			expect(() =>
				makeStringSelectMenuWithOptions()
					.spliceOptions(0, 0, ...Array.from({ length: 26 }, () => selectMenuOptionData))
					.toJSON(),
			).toThrow();

			expect(() =>
				makeStringSelectMenuWithOptions()
					.setOptions(Array.from({ length: 25 }, () => selectMenuOptionData))
					.spliceOptions(-1, 2, selectMenuOptionData, selectMenuOptionData)
					.toJSON(),
			).toThrow();
		});
	});
});
