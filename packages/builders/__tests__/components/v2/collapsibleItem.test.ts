import { type APICollapsibleItem, ButtonStyle, ComponentType } from 'discord-api-types/v10';
import { describe, expect, test } from 'vitest';
import { CollapsibleItemBuilder } from '../../../src/components/v2/CollapsibleItem.js';
import { SeparatorBuilder } from '../../../src/components/v2/Separator.js';
import { TextDisplayBuilder } from '../../../src/components/v2/TextDisplay.js';

const textDisplay = { type: ComponentType.TextDisplay as const, content: 'test' };

const itemData: APICollapsibleItem = {
	label: 'label',
	description: 'description',
	expanded: true,
	components: [textDisplay],
};

const withComponents = (count: number) =>
	new CollapsibleItemBuilder({ label: 'label', components: Array.from({ length: count }, () => textDisplay) });

describe('CollapsibleItem', () => {
	test('GIVEN an empty collapsible item THEN throws error', () => {
		expect(() => new CollapsibleItemBuilder().toJSON()).toThrowError();
	});

	test('GIVEN a collapsible item without components THEN throws error', () => {
		expect(() => new CollapsibleItemBuilder().setLabel('label').toJSON()).toThrowError();
	});

	test('GIVEN a collapsible item without a label THEN throws error', () => {
		expect(() => new CollapsibleItemBuilder().addTextDisplayComponents(textDisplay).toJSON()).toThrowError();
	});

	test('GIVEN a label or description outside 1-100 characters THEN throws error', () => {
		expect(() => new CollapsibleItemBuilder().setLabel('')).toThrowError();
		expect(() => new CollapsibleItemBuilder().setLabel('a'.repeat(101))).toThrowError();
		expect(() => new CollapsibleItemBuilder().setDescription('')).toThrowError();
		expect(() => new CollapsibleItemBuilder().setDescription('a'.repeat(101))).toThrowError();
		expect(() =>
			new CollapsibleItemBuilder().setLabel('a'.repeat(100)).setDescription('a'.repeat(100)),
		).not.toThrowError();

		expect(() => new CollapsibleItemBuilder({ ...itemData, description: '' }).toJSON()).toThrowError();
		expect(() => new CollapsibleItemBuilder({ ...itemData, description: 'a'.repeat(101) }).toJSON()).toThrowError();
		// @ts-expect-error: Invalid expanded
		expect(() => new CollapsibleItemBuilder({ ...itemData, expanded: 'yes' }).toJSON()).toThrowError();
	});

	test('GIVEN 1-40 components THEN only 41 or more throw', () => {
		expect(() => withComponents(40).toJSON()).not.toThrowError();
		expect(() => withComponents(41).toJSON()).toThrowError();
	});

	test('GIVEN a collapsible inside a collapsible item THEN throws error', () => {
		const nested = { type: ComponentType.Collapsible as const, items: [{ label: 'inner', components: [textDisplay] }] };

		// @ts-expect-error: Discord doesn't allow a collapsible inside a collapsible
		expect(() => new CollapsibleItemBuilder({ label: 'label', components: [nested] }).toJSON()).toThrowError(
			'A collapsible item cannot contain a collapsible.',
		);
		// @ts-expect-error: Discord doesn't allow a collapsible inside a collapsible
		expect(() => new CollapsibleItemBuilder({ label: 'label' }).spliceComponents(0, 0, nested).toJSON()).toThrowError(
			'A collapsible item cannot contain a collapsible.',
		);
	});

	test('GIVEN a collapsible item with pre-defined data THEN return valid toJSON data', () => {
		expect(new CollapsibleItemBuilder(itemData).toJSON()).toEqual(itemData);
	});

	test('GIVEN a collapsible item using setters THEN return valid toJSON data', () => {
		const item = new CollapsibleItemBuilder()
			.setLabel('label')
			.setDescription('description')
			.setExpanded()
			.addTextDisplayComponents((builder) => builder.setContent('test'));

		expect(item.toJSON()).toEqual(itemData);
	});

	test('GIVEN a collapsible item with a cleared description THEN return valid toJSON data', () => {
		const item = new CollapsibleItemBuilder(itemData).clearDescription().setExpanded(false);

		expect(item.toJSON()).toEqual({ label: 'label', expanded: false, components: [textDisplay] });
	});

	test('GIVEN a collapsible item with every component type THEN return valid toJSON data', () => {
		const button = {
			type: ComponentType.Button as const,
			style: ButtonStyle.Primary as const,
			custom_id: 'test',
			label: 'test',
		};
		const actionRow = { type: ComponentType.ActionRow as const, components: [button] };
		const file = { type: ComponentType.File as const, file: { url: 'attachment://file.png' } };
		const mediaGallery = {
			type: ComponentType.MediaGallery as const,
			items: [{ media: { url: 'https://discord.com' } }],
		};
		const section = { type: ComponentType.Section as const, components: [textDisplay], accessory: button };
		const separator = { type: ComponentType.Separator as const };

		const item = new CollapsibleItemBuilder()
			.setLabel('label')
			.addActionRowComponents(actionRow)
			.addFileComponents(file)
			.addMediaGalleryComponents(mediaGallery)
			.addSectionComponents(section)
			.addSeparatorComponents(new SeparatorBuilder())
			.addTextDisplayComponents(new TextDisplayBuilder().setContent('test'));

		expect(item.toJSON()).toEqual({
			label: 'label',
			components: [actionRow, file, mediaGallery, section, separator, textDisplay],
		});
		expect(new CollapsibleItemBuilder({ label: 'label', components: item.toJSON().components }).toJSON()).toEqual(
			item.toJSON(),
		);
	});

	test('GIVEN a collapsible item with spliced components THEN return valid toJSON data', () => {
		const item = new CollapsibleItemBuilder(itemData).spliceComponents(0, 1, new SeparatorBuilder(), {
			type: ComponentType.TextDisplay,
			content: 'spliced',
		});

		expect(item.components).toHaveLength(2);
		expect(item.toJSON().components).toEqual([
			{ type: ComponentType.Separator },
			{ type: ComponentType.TextDisplay, content: 'spliced' },
		]);
	});
});
