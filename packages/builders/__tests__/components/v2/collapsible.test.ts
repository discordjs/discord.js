import { type APICollapsibleComponent, ComponentType, MessageFlags } from 'discord-api-types/v10';
import { describe, expect, test } from 'vitest';
import { createComponentBuilder } from '../../../src/components/Components.js';
import { CollapsibleBuilder } from '../../../src/components/v2/Collapsible.js';
import { CollapsibleItemBuilder } from '../../../src/components/v2/CollapsibleItem.js';
import { ContainerBuilder } from '../../../src/components/v2/Container.js';
import { MessageBuilder } from '../../../src/messages/Message.js';

const textDisplay = { type: ComponentType.TextDisplay as const, content: 'test' };

const item1 = { label: 'first', components: [textDisplay] };
const item2 = { label: 'second', description: 'description', expanded: true, components: [textDisplay] };

const collapsibleData: APICollapsibleComponent = {
	type: ComponentType.Collapsible,
	id: 123,
	items: [item1, item2],
};

describe('Collapsible', () => {
	test('GIVEN an empty collapsible THEN throws error', () => {
		expect(() => new CollapsibleBuilder().toJSON()).toThrow();
	});

	test('GIVEN a collapsible with more than 10 items THEN throws error', () => {
		const collapsible = new CollapsibleBuilder().addItems(Array.from({ length: 11 }, () => item1));

		expect(() => collapsible.toJSON()).toThrow();
	});

	test('GIVEN a collapsible with pre-defined items THEN return valid toJSON data', () => {
		expect(new CollapsibleBuilder(collapsibleData).toJSON()).toEqual(collapsibleData);
		expect(createComponentBuilder(collapsibleData)).toBeInstanceOf(CollapsibleBuilder);
	});

	test('GIVEN a collapsible with items added via addItems THEN return valid toJSON data', () => {
		const collapsible = new CollapsibleBuilder().setId(123).addItems(new CollapsibleItemBuilder(item1), (builder) =>
			builder
				.setLabel('second')
				.setDescription('description')
				.setExpanded()
				.addTextDisplayComponents((textDisplay) => textDisplay.setContent('test')),
		);

		expect(collapsible.toJSON()).toEqual(collapsibleData);
	});

	test('GIVEN a collapsible with an array of raw items passed to addItems THEN return valid toJSON data', () => {
		const collapsible = new CollapsibleBuilder().addItems([item1, item2]);

		expect(collapsible.toJSON()).toEqual({ type: ComponentType.Collapsible, items: [item1, item2] });
	});

	test('GIVEN a collapsible with spliced items THEN return valid toJSON data', () => {
		const collapsible = new CollapsibleBuilder(collapsibleData).spliceItems(0, 1, (builder) =>
			builder.setLabel('spliced').addTextDisplayComponents(textDisplay),
		);

		expect(collapsible.items).toHaveLength(2);
		expect(collapsible.toJSON()).toEqual({
			...collapsibleData,
			items: [{ label: 'spliced', components: [textDisplay] }, item2],
		});
	});

	test('GIVEN a collapsible with an invalid item THEN throws error', () => {
		const collapsible = new CollapsibleBuilder().addItems((builder) => builder.setLabel('label'));

		expect(() => collapsible.toJSON()).toThrow();
	});

	test('GIVEN a container with a collapsible THEN return valid toJSON data', () => {
		const container = new ContainerBuilder().addCollapsibleComponents(collapsibleData);

		expect(container.toJSON()).toEqual({ type: ComponentType.Container, components: [collapsibleData] });
	});

	test('GIVEN a message with a collapsible THEN return valid toJSON data', () => {
		const message = new MessageBuilder()
			.setFlags(MessageFlags.IsComponentsV2)
			.addCollapsibleComponents(new CollapsibleBuilder(collapsibleData));

		expect(message.toJSON().components).toEqual([collapsibleData]);
	});
});
