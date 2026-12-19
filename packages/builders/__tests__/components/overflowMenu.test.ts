import {
	ComponentType,
	MenuActionItemStyle,
	type APIMenuActionItemComponentWithCustomId,
	type APIMenuActionItemComponentWithURL,
} from 'discord-api-types/v10';
import { describe, test, expect } from 'vitest';
import {
	DangerMenuActionItemBuilder,
	DefaultMenuActionItemBuilder,
} from '../../src/components/overflowMenu/CustomIdMenuActionItem.js';
import { LinkMenuActionItemBuilder } from '../../src/components/overflowMenu/LinkMenuActionItem.js';
import { OverflowMenuBuilder } from '../../src/components/overflowMenu/OverflowMenu.js';
import { OverflowMenuGroupBuilder } from '../../src/components/overflowMenu/OverflowMenuGroup.js';

const longStr =
	'looooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooong';

const interactionData: APIMenuActionItemComponentWithCustomId = {
	type: ComponentType.MenuActionItem,
	custom_id: 'test',
	label: 'test',
	description: 'description',
	style: MenuActionItemStyle.Default,
	disabled: true,
};

describe('Menu Action Components', () => {
	describe('Assertion Tests', () => {
		test('GIVEN valid fields THEN builder does not throw', () => {
			expect(() => new DefaultMenuActionItemBuilder().setCustomId('custom').setLabel('test').toJSON()).not.toThrow();

			expect(() => {
				const item = new DefaultMenuActionItemBuilder()
					.setCustomId('custom')
					.setLabel('test')
					.setDisabled(true)
					.setEmoji({ name: 'test' });

				item.toJSON();
			}).not.toThrow();

			expect(() => {
				const item = new DangerMenuActionItemBuilder()
					.setCustomId('custom')
					.setLabel('a'.repeat(80))
					.setDescription('describe');
				item.toJSON();
			}).not.toThrow();

			expect(() => {
				const item = new DangerMenuActionItemBuilder().setCustomId('custom').setEmoji({ name: 'ok' }).setLabel('test');
				item.toJSON();
			}).not.toThrow();

			expect(() => {
				const item = new LinkMenuActionItemBuilder().setURL('https://discord.js.org').setLabel('a'.repeat(80));
				item.toJSON();
			}).not.toThrow();

			expect(() => {
				const item = new LinkMenuActionItemBuilder()
					.setURL('https://discord.js.org')
					.setEmoji({ name: 'ok' })
					.setLabel('test');
				item.toJSON();
			}).not.toThrow();

			expect(() =>
				new LinkMenuActionItemBuilder().setLabel('label').setURL('https://google.com').toJSON(),
			).not.toThrow();
		});

		test('GIVEN an id THEN every menu action item style serializes it', () => {
			expect(new DefaultMenuActionItemBuilder().setCustomId('custom').setLabel('test').setId(5).toJSON().id).toBe(5);
			expect(new DangerMenuActionItemBuilder().setCustomId('custom').setLabel('test').setId(5).toJSON().id).toBe(5);
			expect(
				new LinkMenuActionItemBuilder().setURL('https://discord.js.org').setLabel('test').setId(5).toJSON().id,
			).toBe(5);
		});

		test('GIVEN invalid fields THEN build does throw', () => {
			expect(() => {
				new DefaultMenuActionItemBuilder().setCustomId(longStr).toJSON();
			}).toThrow();

			expect(() => {
				// @ts-expect-error: Invalid emoji
				const item = new DefaultMenuActionItemBuilder().setEmoji('test');
				item.toJSON();
			}).toThrow();

			expect(() => {
				const item = new DefaultMenuActionItemBuilder();
				item.toJSON();
			}).toThrow();

			expect(() => {
				const item = new DefaultMenuActionItemBuilder().setCustomId('test');
				item.toJSON();
			}).toThrow();

			// @ts-expect-error: Invalid style
			expect(() => new DefaultMenuActionItemBuilder().setCustomId('hi').setStyle(24).toJSON()).toThrow();
			expect(() => new DefaultMenuActionItemBuilder().setCustomId('hi').setLabel(longStr).toJSON()).toThrow();
			// @ts-expect-error: Invalid parameter for disabled
			expect(() => new DefaultMenuActionItemBuilder().setCustomId('hi').setDisabled(0).toJSON()).toThrow();
			// @ts-expect-error: Invalid emoji
			expect(() => new DefaultMenuActionItemBuilder().setCustomId('hi').setEmoji('foo').toJSON()).toThrow();

			expect(() =>
				new LinkMenuActionItemBuilder()
					.setLabel('label')
					.setURL(`https://google.com/${'a'.repeat(512)}`)
					.toJSON(),
			).toThrow();
		});

		test('GIVEN valid input THEN valid JSON outputs are given', () => {
			expect(
				new DefaultMenuActionItemBuilder(interactionData).clearDescription().setDescription('description').toJSON(),
			).toEqual(interactionData);

			expect(
				new DefaultMenuActionItemBuilder()
					.setCustomId(interactionData.custom_id)
					.setLabel(interactionData.label)
					.setDisabled(interactionData.disabled)
					.setDescription('description')
					.toJSON(),
			).toEqual(interactionData);

			const linkData: APIMenuActionItemComponentWithURL = {
				type: ComponentType.MenuActionItem,
				label: 'test',
				style: MenuActionItemStyle.Link,
				disabled: true,
				url: 'https://google.com',
			};

			expect(new LinkMenuActionItemBuilder(linkData).toJSON()).toEqual(linkData);

			expect(new DangerMenuActionItemBuilder(interactionData).clearEmoji().toJSON().emoji).toBeUndefined();
		});
	});
});

describe('Overflow Menu Components', () => {
	test('GIVEN valid fields THEN builder does not throw', () => {
		expect(() =>
			new OverflowMenuBuilder({ groups: [{ components: [interactionData] }] })
				.addGroups((group) =>
					group
						.setLabel('label')
						.addDangerMenuActionItemComponents((item) => item.setCustomId('123').setLabel('test'))
						.addDefaultMenuActionItemComponents(interactionData)
						.addLinkMenuActionItemComponents((link) => link.setURL('https://discord.js.org/').setLabel('more')),
				)
				.toJSON(),
		).not.toThrow();

		expect(() =>
			new OverflowMenuBuilder()
				.addGroups(
					new OverflowMenuGroupBuilder({ components: [interactionData] })
						.addComponents(new DefaultMenuActionItemBuilder(interactionData))
						.spliceComponents(0, 1),
					(group) => group.addDefaultMenuActionItemComponents(interactionData),
				)
				.spliceGroups(0, 1)
				.toJSON(),
		).not.toThrow();
	});

	test('GIVEN a group with a cleared label THEN the label is omitted', () => {
		const group = new OverflowMenuGroupBuilder({ label: 'label', components: [interactionData] });

		expect(group.toJSON().label).toBe('label');
		expect(group.clearLabel().toJSON().label).toBeUndefined();
	});

	test('GIVEN API data without a style THEN the item uses the default style', () => {
		const { style, ...withoutStyle } = interactionData;
		const group = new OverflowMenuGroupBuilder({ components: [withoutStyle] });

		expect(group.components[0]).toBeInstanceOf(DefaultMenuActionItemBuilder);
		expect(group.toJSON().components[0]!.style).toBe(MenuActionItemStyle.Default);
	});

	test('GIVEN valid sub builders THEN properties contain those builders', () => {
		const item = new DefaultMenuActionItemBuilder(interactionData);

		expect(new OverflowMenuGroupBuilder().addComponents(item).components).toEqual([item]);
		expect(new OverflowMenuBuilder().addGroups((group) => group.addComponents(item)).groups[0]).toBeInstanceOf(
			OverflowMenuGroupBuilder,
		);
	});
});
