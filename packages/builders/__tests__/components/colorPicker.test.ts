import { ComponentType } from 'discord-api-types/v10';
import { describe, test, expect } from 'vitest';
import type { APIColorPickerComponent } from '../../src/components/colorPicker/REMOVEBEFOREMERGE_ColorPicker.js';
import { ColorPickerBuilder, LabelBuilder } from '../../src/index.js';

const colorPickerComponent = () => new ColorPickerBuilder();

describe('Color Picker Components', () => {
	describe('Assertion Tests', () => {
		test('GIVEN valid fields THEN builder does not throw', () => {
			expect(() => {
				colorPickerComponent().setCustomId('foobar').toJSON();
			}).not.toThrow();

			expect(() => {
				colorPickerComponent().setCustomId('foobar').setRequired(false).setDefaultColor(0).toJSON();
			}).not.toThrow();

			expect(() => {
				colorPickerComponent().setCustomId('foobar').setDefaultColor(0xffffff).toJSON();
			}).not.toThrow();

			expect(() => {
				colorPickerComponent().setCustomId('a'.repeat(100)).toJSON();
			}).not.toThrow();
		});
	});

	test('GIVEN invalid fields THEN builder throws', () => {
		expect(() => colorPickerComponent().toJSON()).toThrow();

		expect(() => colorPickerComponent().setCustomId('a'.repeat(101)).toJSON()).toThrow();

		expect(() => colorPickerComponent().setCustomId('a').setDefaultColor(-1).toJSON()).toThrow();

		expect(() => colorPickerComponent().setCustomId('a').setDefaultColor(0x1000000).toJSON()).toThrow();

		expect(() => colorPickerComponent().setCustomId('a').setDefaultColor(1.5).toJSON()).toThrow();

		expect(() => colorPickerComponent().setCustomId('a').setDefaultColor(Number.NaN).toJSON()).toThrow();

		expect(() =>
			new LabelBuilder()
				.setLabel('label')
				.setColorPickerComponent((colorPicker) => colorPicker.setCustomId('a').setDefaultColor(-1))
				.toJSON(),
		).toThrow();
	});

	test('GIVEN valid input THEN valid JSON outputs are given', () => {
		const colorPickerData = {
			// oxlint-disable-next-line no-warning-comments -- will remove once dapi types gets the change
			type: 28, // TODO: ComponentType.ColorPicker
			custom_id: 'custom id',
			required: false,
			default: 0x5865f2,
			id: 5,
		} satisfies APIColorPickerComponent;

		expect(new ColorPickerBuilder(colorPickerData).toJSON()).toEqual(colorPickerData);

		expect(
			colorPickerComponent().setCustomId('custom id').setRequired(false).setDefaultColor(0x5865f2).setId(5).toJSON(),
		).toEqual(colorPickerData);
	});

	test('GIVEN a default color THEN it can be cleared', () => {
		expect(colorPickerComponent().setCustomId('a').setDefaultColor(0x5865f2).clearDefaultColor().toJSON()).toEqual({
			// oxlint-disable-next-line no-warning-comments -- will remove once dapi types gets the change
			type: 28, // TODO: ComponentType.ColorPicker
			custom_id: 'a',
		});
	});

	test('GIVEN a label with color picker API data THEN it builds the color picker', () => {
		const labelData = {
			type: ComponentType.Label as const,
			label: 'label',
			// oxlint-disable-next-line no-warning-comments -- will remove once dapi types gets the change
			component: { type: 28, custom_id: 'color', default: 0 }, // TODO: ComponentType.ColorPicker
		};

		expect(new LabelBuilder(labelData).toJSON()).toEqual(labelData);

		expect(
			new LabelBuilder()
				.setLabel('label')
				.setColorPickerComponent((colorPicker) => colorPicker.setCustomId('color').setDefaultColor(0))
				.toJSON(),
		).toEqual(labelData);
	});
});
