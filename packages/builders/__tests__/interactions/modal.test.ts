import { ComponentType, TextInputStyle, type APIModalInteractionResponseCallbackData } from 'discord-api-types/v10';
import { describe, test, expect, vi } from 'vitest';
import { ModalBuilder, TextInputBuilder, LabelBuilder, TextDisplayBuilder } from '../../src/index.js';

const modal = () => new ModalBuilder();

const label = () =>
	new LabelBuilder()
		.setLabel('label')
		.setTextInputComponent(new TextInputBuilder().setCustomId('text').setStyle(TextInputStyle.Short));

const textDisplay = () => new TextDisplayBuilder().setContent('text');

describe('Modals', () => {
	test('GIVEN modal components THEN serializes them without nested validation', () => {
		const labelComponent = label();
		const textDisplayComponent = textDisplay();
		const labelToJSON = vi.spyOn(labelComponent, 'toJSON');
		const textDisplayToJSON = vi.spyOn(textDisplayComponent, 'toJSON');

		modal()
			.setTitle('test')
			.setCustomId('foobar')
			.addLabelComponents(labelComponent)
			.addTextDisplayComponents(textDisplayComponent)
			.toJSON();

		expect(labelToJSON).toHaveBeenCalledWith(false);
		expect(textDisplayToJSON).toHaveBeenCalledWith(false);
	});

	test('GIVEN an invalid label component THEN it throws', () => {
		expect(() =>
			modal().setTitle('test').setCustomId('foobar').addLabelComponents(new LabelBuilder().setLabel('label')).toJSON(),
		).toThrow();
	});

	test('GIVEN an invalid text display component THEN it throws', () => {
		expect(() =>
			modal().setTitle('test').setCustomId('foobar').addTextDisplayComponents(new TextDisplayBuilder()).toJSON(),
		).toThrow();
	});

	test('GIVEN a legacy action row with a valid text input THEN valid JSON output is given', () => {
		const modalData = {
			title: 'title',
			custom_id: 'custom id',
			components: [
				{
					type: ComponentType.ActionRow,
					id: 1,
					components: [
						{
							type: ComponentType.TextInput,
							custom_id: 'text',
							style: TextInputStyle.Short,
						},
					],
				},
			],
		} satisfies APIModalInteractionResponseCallbackData;

		expect(new ModalBuilder(modalData).toJSON()).toEqual(modalData);
	});

	test('GIVEN a legacy action row with an invalid text input THEN it throws', () => {
		expect(() =>
			new ModalBuilder({
				title: 'title',
				custom_id: 'custom id',
				components: [
					{
						type: ComponentType.ActionRow,
						components: [
							// @ts-expect-error: Missing required TextInput style
							{
								type: ComponentType.TextInput,
								custom_id: 'text',
							},
						],
					},
				],
			}).toJSON(),
		).toThrow();
	});

	test('GIVEN valid fields THEN builder does not throw', () => {
		expect(() => modal().setTitle('test').setCustomId('foobar').addLabelComponents(label()).toJSON()).not.toThrow();

		expect(() => modal().setTitle('test').setCustomId('foobar').addLabelComponents(label()).toJSON()).not.toThrow();

		expect(() =>
			modal().setTitle('test').setCustomId('foobar').addTextDisplayComponents(textDisplay()).toJSON(),
		).not.toThrow();
	});

	test('GIVEN invalid fields THEN builder does throw', () => {
		expect(() => modal().setTitle('test').setCustomId('foobar').toJSON()).toThrow();

		// @ts-expect-error: Custom id is invalid
		expect(() => modal().setTitle('test').setCustomId(42).toJSON()).toThrow();
	});

	test('GIVEN valid input THEN valid JSON outputs are given', () => {
		const modalData = {
			title: 'title',
			custom_id: 'custom id',
			components: [
				{
					type: ComponentType.Label,
					id: 33,
					label: 'label',
					description: 'description',
					component: {
						type: ComponentType.TextInput,
						style: TextInputStyle.Paragraph,
						custom_id: 'custom id',
					},
				},
				{
					type: ComponentType.TextDisplay,
					content: 'yooooooooo',
				},
			],
		} satisfies APIModalInteractionResponseCallbackData;

		expect(new ModalBuilder(modalData).toJSON()).toEqual(modalData);

		expect(
			modal()
				.setTitle(modalData.title)
				.setCustomId('custom id')
				.addLabelComponents(
					new LabelBuilder()
						.setId(33)
						.setLabel('label')
						.setDescription('description')
						.setTextInputComponent(new TextInputBuilder().setCustomId('custom id').setStyle(TextInputStyle.Paragraph)),
				)
				.addTextDisplayComponents((textDisplay) => textDisplay.setContent('yooooooooo'))
				.toJSON(),
		).toEqual(modalData);
	});
});
