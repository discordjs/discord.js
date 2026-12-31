import { ComponentType, TextInputStyle, type APITextInputComponent } from 'discord-api-types/v10';
import { describe, test, expect } from 'vitest';
import { TextInputBuilder } from '../../src/components/textInput/TextInput.js';

const textInputComponent = () => new TextInputBuilder();

describe('Text Input Components', () => {
	describe('Assertion Tests', () => {
		test('GIVEN valid fields THEN builder does not throw', () => {
			expect(() => {
				textInputComponent().setCustomId('foobar').setStyle(TextInputStyle.Paragraph).toJSON();
			}).not.toThrow();

			expect(() => {
				textInputComponent().setCustomId('foobar').setValue('').setStyle(TextInputStyle.Paragraph).toJSON();
			}).not.toThrow();

			expect(() => {
				textInputComponent()
					.setCustomId('foobar')
					.setMaxLength(100)
					.setMinLength(1)
					.setPlaceholder('bar')
					.setRequired(true)
					.setStyle(TextInputStyle.Paragraph)
					.toJSON();
			}).not.toThrow();

			expect(() => {
				textInputComponent().setCustomId('Custom').setStyle(TextInputStyle.Short).toJSON();
			}).not.toThrow();
		});

		test('rejects text input bounds when min_length exceeds max_length', () => {
			expect(() =>
				textInputComponent()
					.setCustomId('test')
					.setStyle(TextInputStyle.Paragraph)
					.setMinLength(2)
					.setMaxLength(1)
					.toJSON(),
			).toThrow();
		});

		test('allows equal and individually set text input length bounds', () => {
			expect(() =>
				textInputComponent()
					.setCustomId('test')
					.setStyle(TextInputStyle.Paragraph)
					.setMinLength(2)
					.setMaxLength(2)
					.toJSON(),
			).not.toThrow();
			expect(() =>
				textInputComponent().setCustomId('test').setStyle(TextInputStyle.Paragraph).setMinLength(2).toJSON(),
			).not.toThrow();
			expect(() =>
				textInputComponent().setCustomId('test').setStyle(TextInputStyle.Paragraph).setMaxLength(2).toJSON(),
			).not.toThrow();
		});
	});

	test('GIVEN invalid fields THEN builder throws', () => {
		expect(() => textInputComponent().toJSON()).toThrow();
		expect(() => {
			textInputComponent()
				.setCustomId('a'.repeat(500))
				.setMaxLength(100)
				.setPlaceholder('a'.repeat(500))
				.setStyle(3 as TextInputStyle)
				.toJSON();
		}).toThrow();
	});

	test('GIVEN valid input THEN valid JSON outputs are given', () => {
		const textInputData = {
			type: ComponentType.TextInput,
			custom_id: 'custom id',
			placeholder: 'placeholder',
			max_length: 100,
			min_length: 10,
			value: 'value',
			required: false,
			style: TextInputStyle.Paragraph,
		} satisfies APITextInputComponent;

		expect(new TextInputBuilder(textInputData).toJSON()).toEqual(textInputData);
		expect(
			textInputComponent()
				.setCustomId(textInputData.custom_id)
				.setPlaceholder(textInputData.placeholder)
				.setMaxLength(textInputData.max_length)
				.setMinLength(textInputData.min_length)
				.setValue(textInputData.value)
				.setRequired(textInputData.required)
				.setStyle(textInputData.style)
				.toJSON(),
		).toEqual(textInputData);
	});
});
