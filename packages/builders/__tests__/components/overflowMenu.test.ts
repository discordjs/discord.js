import {
	ComponentType,
	MenuActionItemStyle,
	type APIMenuActionItemComponentWithCustomId,
	type APIMenuActionItemComponentWithURL,
	type APIOverflowMenuComponent,
} from 'discord-api-types/v10';
import { describe, test, expect } from 'vitest';
import { ActionRowBuilder, createComponentBuilder } from '../../src';
import { MenuActionItemBuilder } from '../../src/components/overflowMenu/MenuActionItem';
import { OverflowMenuBuilder } from '../../src/components/overflowMenu/OverflowMenu';
import { OverflowMenuGroupBuilder } from '../../src/components/overflowMenu/OverflowMenuGroup';

const longStr =
	'looooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooong';

const customIdItemData: APIMenuActionItemComponentWithCustomId = {
	type: ComponentType.MenuActionItem,
	custom_id: 'test',
	label: 'test',
	description: 'description',
	style: MenuActionItemStyle.Default,
	disabled: true,
};

const linkItemData: APIMenuActionItemComponentWithURL = {
	type: ComponentType.MenuActionItem,
	label: 'test',
	style: MenuActionItemStyle.Link,
	disabled: true,
	url: 'https://google.com',
};

const item = () => new MenuActionItemBuilder().setCustomId('custom').setLabel('test');

const items = (count: number) => Array.from({ length: count }, (_, index) => item().setCustomId(`item-${index}`));

describe('Menu Action Item Components', () => {
	describe('Assertion Tests', () => {
		test('GIVEN valid fields THEN builder does not throw', () => {
			expect(() => item().toJSON()).not.toThrow();
			expect(() => item().setStyle(MenuActionItemStyle.Default).toJSON()).not.toThrow();
			expect(() => item().setStyle(MenuActionItemStyle.Danger).setDescription('describe').toJSON()).not.toThrow();
			expect(() => item().setDisabled(true).setEmoji({ name: 'test' }).toJSON()).not.toThrow();
			expect(() => item().setLabel('a'.repeat(80)).toJSON()).not.toThrow();
			expect(() =>
				new MenuActionItemBuilder()
					.setStyle(MenuActionItemStyle.Link)
					.setURL('https://discord.js.org')
					.setLabel('test')
					.toJSON(),
			).not.toThrow();
		});

		test('GIVEN invalid fields THEN build does throw', () => {
			expect(() => new MenuActionItemBuilder().setCustomId(longStr)).toThrowError();
			expect(() => item().setLabel(longStr)).toThrowError();
			expect(() => item().setDescription('a'.repeat(101))).toThrowError();
			// @ts-expect-error: Invalid emoji
			expect(() => item().setEmoji('test')).toThrowError();
			// @ts-expect-error: Invalid style
			expect(() => item().setStyle(24)).toThrowError();
			// @ts-expect-error: Invalid parameter for disabled
			expect(() => item().setDisabled(0)).toThrowError();
			expect(() => new MenuActionItemBuilder().setURL(`https://google.com/${'a'.repeat(512)}`)).toThrowError();

			expect(() => new MenuActionItemBuilder().setCustomId('custom').toJSON()).toThrowError();
			expect(() => new MenuActionItemBuilder().setLabel('test').toJSON()).toThrowError(
				'Non-link menu action items must have a custom id.',
			);
			expect(() =>
				new MenuActionItemBuilder().setStyle(MenuActionItemStyle.Link).setLabel('test').toJSON(),
			).toThrowError('Link menu action items must have a URL.');
			expect(() =>
				new MenuActionItemBuilder()
					.setStyle(MenuActionItemStyle.Link)
					.setURL('https://discord.js.org')
					.setCustomId('custom')
					.setLabel('test')
					.toJSON(),
			).toThrowError('Link menu action items cannot have a custom id.');
			expect(() => item().setURL('https://discord.js.org').toJSON()).toThrowError(
				'Non-link menu action items cannot have a URL.',
			);
		});

		test('GIVEN valid input THEN valid JSON outputs are given', () => {
			expect(new MenuActionItemBuilder(customIdItemData).toJSON()).toEqual(customIdItemData);
			expect(
				new MenuActionItemBuilder()
					.setCustomId(customIdItemData.custom_id)
					.setLabel(customIdItemData.label)
					.setStyle(MenuActionItemStyle.Default)
					.setDisabled(true)
					.setDescription('description')
					.toJSON(),
			).toEqual(customIdItemData);
			expect(new MenuActionItemBuilder(linkItemData).toJSON()).toEqual(linkItemData);
			expect(item().setId(5).toJSON().id).toBe(5);
			expect(new MenuActionItemBuilder(customIdItemData).clearDescription().toJSON().description).toBeUndefined();
			expect(item().setEmoji({ name: 'ok' }).clearEmoji().toJSON().emoji).toBeUndefined();
		});

		test('GIVEN API data without a style THEN it builds as a custom id item', () => {
			const { style, ...withoutStyle } = customIdItemData;
			void style;

			expect(new MenuActionItemBuilder(withoutStyle).toJSON()).toEqual(withoutStyle);
		});
	});
});

describe('Overflow Menu Components', () => {
	test('GIVEN valid fields THEN builder does not throw', () => {
		expect(() =>
			new OverflowMenuBuilder({ groups: [{ components: [customIdItemData] }] })
				.addGroups((group) =>
					group
						.setLabel('label')
						.addComponents(
							(menuItem) => menuItem.setCustomId('123').setLabel('test').setStyle(MenuActionItemStyle.Danger),
							linkItemData,
						),
				)
				.toJSON(),
		).not.toThrow();

		expect(() =>
			new OverflowMenuBuilder()
				.addGroups(
					new OverflowMenuGroupBuilder({ components: [customIdItemData] })
						.addComponents(new MenuActionItemBuilder(customIdItemData))
						.spliceComponents(0, 1),
					(group) => group.addComponents(customIdItemData),
				)
				.spliceGroups(0, 1)
				.toJSON(),
		).not.toThrow();
	});

	test('GIVEN invalid group or item counts THEN it throws', () => {
		expect(() => new OverflowMenuBuilder().toJSON()).toThrowError();
		expect(() => new OverflowMenuBuilder().addGroups(new OverflowMenuGroupBuilder()).toJSON()).toThrowError();
		expect(() => new OverflowMenuGroupBuilder().addComponents(items(9))).toThrowError();
		expect(() =>
			new OverflowMenuBuilder().addGroups(Array.from({ length: 9 }, () => new OverflowMenuGroupBuilder())),
		).toThrowError();
		expect(() =>
			new OverflowMenuBuilder()
				.addGroups(
					new OverflowMenuGroupBuilder().addComponents(items(5)),
					new OverflowMenuGroupBuilder().addComponents(items(4)),
				)
				.toJSON(),
		).toThrowError('An overflow menu can have at most 8 items across all groups.');
		expect(() => new OverflowMenuGroupBuilder().setLabel(longStr)).toThrowError();
	});

	test('GIVEN valid input THEN valid JSON outputs are given', () => {
		const data: APIOverflowMenuComponent = {
			type: ComponentType.OverflowMenu,
			groups: [{ label: 'label', components: [customIdItemData, linkItemData] }],
		};

		expect(new OverflowMenuBuilder(data).toJSON()).toEqual(data);
		expect(
			new OverflowMenuBuilder()
				.addGroups((group) => group.setLabel('label').addComponents(customIdItemData, linkItemData))
				.toJSON(),
		).toEqual(data);
	});

	test('GIVEN a group with a cleared label THEN the label is omitted', () => {
		const group = new OverflowMenuGroupBuilder({ label: 'label', components: [customIdItemData] });

		expect(group.toJSON().label).toBe('label');
		expect(group.clearLabel().toJSON().label).toBeUndefined();
	});

	test('GIVEN API data THEN createComponentBuilder and ActionRowBuilder return overflow builders', () => {
		const data: APIOverflowMenuComponent = {
			type: ComponentType.OverflowMenu,
			groups: [{ components: [customIdItemData] }],
		};

		expect(createComponentBuilder(data)).toBeInstanceOf(OverflowMenuBuilder);
		expect(createComponentBuilder(customIdItemData)).toBeInstanceOf(MenuActionItemBuilder);

		const row = new ActionRowBuilder({ type: ComponentType.ActionRow, components: [data] });

		expect(row.components[0]).toBeInstanceOf(OverflowMenuBuilder);
		expect(row.toJSON()).toEqual({ type: ComponentType.ActionRow, components: [data] });
	});

	test('GIVEN valid sub builders THEN properties contain those builders', () => {
		const menuItem = new MenuActionItemBuilder(customIdItemData);
		const group = new OverflowMenuGroupBuilder().addComponents(menuItem);

		expect(group.components).toEqual([menuItem]);
		expect(new OverflowMenuBuilder().addGroups(group).groups[0]).toBe(group);
	});
});
