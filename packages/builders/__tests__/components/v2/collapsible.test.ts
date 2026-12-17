import { type APICollapsibleComponent, ComponentType } from 'discord-api-types/v10';
import { describe, expect, test } from 'vitest';
import { createComponentBuilder } from '../../../src/components/Components.js';
import { CollapsibleBuilder } from '../../../src/components/v2/Collapsible.js';
import { CollapsibleItemBuilder } from '../../../src/components/v2/CollapsibleItem.js';
import { ContainerBuilder } from '../../../src/components/v2/Container.js';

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
		expect(() => new CollapsibleBuilder().toJSON()).toThrowError();
	});

	test('GIVEN a collapsible with more than 10 items THEN throws error', () => {
		const collapsible = new CollapsibleBuilder().addItems(Array.from({ length: 11 }, () => item1));

		expect(() => collapsible.toJSON()).toThrowError();
		expect(() => collapsible.spliceItems(0, 1).toJSON()).not.toThrowError();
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

		expect(() => collapsible.toJSON()).toThrowError();
	});

	test('GIVEN a container with a collapsible THEN return valid toJSON data', () => {
		expect(new ContainerBuilder().addCollapsibleComponents(collapsibleData).toJSON()).toEqual({
			type: ComponentType.Container,
			components: [collapsibleData],
		});
		expect(
			new ContainerBuilder()
				.addCollapsibleComponents((collapsible) => collapsible.addItems(item1))
				.spliceComponents(0, 0, collapsibleData)
				.toJSON(),
		).toEqual({
			type: ComponentType.Container,
			components: [collapsibleData, { type: ComponentType.Collapsible, items: [item1] }],
		});

		const container = new ContainerBuilder({ type: ComponentType.Container, components: [collapsibleData] });

		expect(container.components[0]).toBeInstanceOf(CollapsibleBuilder);
		expect(container.toJSON()).toEqual({ type: ComponentType.Container, components: [collapsibleData] });
	});
});
