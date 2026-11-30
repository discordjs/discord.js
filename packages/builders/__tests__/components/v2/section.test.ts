import { ButtonStyle, ComponentType, MenuActionItemStyle } from 'discord-api-types/v10';
import { describe, expect, test, vi } from 'vitest';
import {
	DangerButtonBuilder,
	PrimaryButtonBuilder,
	SecondaryButtonBuilder,
	SuccessButtonBuilder,
} from '../../../src/components/button/CustomIdButton.js';
import { LinkButtonBuilder } from '../../../src/components/button/LinkButton.js';
import { PremiumButtonBuilder } from '../../../src/components/button/PremiumButton.js';
import { OverflowMenuBuilder } from '../../../src/components/overflowMenu/OverflowMenu.js';
import { SectionBuilder } from '../../../src/components/v2/Section.js';
import { TextDisplayBuilder } from '../../../src/components/v2/TextDisplay.js';
import { ThumbnailBuilder } from '../../../src/components/v2/Thumbnail.js';

describe('Section', () => {
	describe('Validation', () => {
		test('GIVEN a section accessory THEN serializes it without nested validation', () => {
			const thumbnail = new ThumbnailBuilder().setURL('https://example.com/image.png');
			const toJSON = vi.spyOn(thumbnail, 'toJSON');
			const section = new SectionBuilder()
				.addTextDisplayComponents(new TextDisplayBuilder().setContent('Hello world'))
				.setThumbnailAccessory(thumbnail);

			section.toJSON();

			expect(toJSON).toHaveBeenCalledWith(false);
		});

		test('GIVEN an invalid thumbnail accessory THEN the section rejects it', () => {
			const section = new SectionBuilder()
				.addTextDisplayComponents(new TextDisplayBuilder().setContent('Hello world'))
				.setThumbnailAccessory(new ThumbnailBuilder());

			expect(() => section.toJSON()).toThrow();
		});

		test('GIVEN an invalid button accessory THEN the section rejects it', () => {
			const section = new SectionBuilder()
				.addTextDisplayComponents(new TextDisplayBuilder().setContent('Hello world'))
				.setPrimaryButtonAccessory(new PrimaryButtonBuilder().setCustomId('click_me'));

			expect(() => section.toJSON()).toThrow();
		});

		test('GIVEN an invalid overflow menu accessory THEN the section rejects it', () => {
			const section = new SectionBuilder()
				.addTextDisplayComponents(new TextDisplayBuilder().setContent('Hello world'))
				.setOverflowMenuAccessory(
					new OverflowMenuBuilder().addGroups((group) =>
						group.addDefaultMenuActionItemComponents((item) => item.setCustomId('click_me')),
					),
				);

			expect(() => section.toJSON()).toThrow();
		});

		test('GIVEN empty section builder THEN throws error on toJSON', () => {
			const section = new SectionBuilder();
			expect(() => section.toJSON()).toThrow();
		});

		test('GIVEN section with text components but no accessory THEN throws error on toJSON', () => {
			const section = new SectionBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('Hello world'));
			expect(() => section.toJSON()).toThrow();
		});

		test('GIVEN section with accessory but no text components THEN throws error on toJSON', () => {
			const section = new SectionBuilder().setThumbnailAccessory(
				new ThumbnailBuilder().setURL('https://example.com/image.png'),
			);
			expect(() => section.toJSON()).toThrow();
		});
	});

	describe('Text display components', () => {
		test('GIVEN section with predefined text components THEN returns valid toJSON data', () => {
			const section = new SectionBuilder({
				components: [{ type: ComponentType.TextDisplay, content: 'Hello world' }],
				accessory: { type: ComponentType.Thumbnail, media: { url: 'https://example.com/image.png' } },
			});

			expect(section.toJSON()).toEqual({
				type: ComponentType.Section,
				components: [{ type: ComponentType.TextDisplay, content: 'Hello world' }],
				accessory: { type: ComponentType.Thumbnail, media: { url: 'https://example.com/image.png' } },
			});
		});

		test('GIVEN section with added text components THEN returns valid toJSON data', () => {
			const section = new SectionBuilder()
				.addTextDisplayComponents(new TextDisplayBuilder().setContent('Hello world'))
				.setThumbnailAccessory(new ThumbnailBuilder().setURL('https://example.com/image.png'));

			expect(section.toJSON()).toEqual({
				type: ComponentType.Section,
				components: [{ type: ComponentType.TextDisplay, content: 'Hello world' }],
				accessory: { type: ComponentType.Thumbnail, media: { url: 'https://example.com/image.png' } },
			});
		});

		test('GIVEN section with multiple text components THEN returns valid toJSON data', () => {
			const section = new SectionBuilder()
				.addTextDisplayComponents(
					new TextDisplayBuilder().setContent('Line 1'),
					new TextDisplayBuilder().setContent('Line 2'),
					new TextDisplayBuilder().setContent('Line 3'),
				)
				.setThumbnailAccessory(new ThumbnailBuilder().setURL('https://example.com/image.png'));

			expect(section.toJSON()).toEqual({
				type: ComponentType.Section,
				components: [
					{ type: ComponentType.TextDisplay, content: 'Line 1' },
					{ type: ComponentType.TextDisplay, content: 'Line 2' },
					{ type: ComponentType.TextDisplay, content: 'Line 3' },
				],
				accessory: { type: ComponentType.Thumbnail, media: { url: 'https://example.com/image.png' } },
			});
		});

		test('GIVEN section with spliced text components THEN returns valid toJSON data', () => {
			const section = new SectionBuilder()
				.addTextDisplayComponents(
					new TextDisplayBuilder().setContent('Original 1'),
					new TextDisplayBuilder().setContent('Will be removed'),
					new TextDisplayBuilder().setContent('Original 3'),
				)
				.spliceTextDisplayComponents(1, 1, new TextDisplayBuilder().setContent('Replacement'))
				.setThumbnailAccessory(new ThumbnailBuilder().setURL('https://example.com/image.png'));

			expect(section.toJSON()).toEqual({
				type: ComponentType.Section,
				components: [
					{ type: ComponentType.TextDisplay, content: 'Original 1' },
					{ type: ComponentType.TextDisplay, content: 'Replacement' },
					{ type: ComponentType.TextDisplay, content: 'Original 3' },
				],
				accessory: { type: ComponentType.Thumbnail, media: { url: 'https://example.com/image.png' } },
			});
		});
	});

	describe('Accessory components', () => {
		test('GIVEN section with thumbnail accessory THEN returns valid toJSON data', () => {
			const section = new SectionBuilder()
				.addTextDisplayComponents(new TextDisplayBuilder().setContent('Hello world'))
				.setThumbnailAccessory(new ThumbnailBuilder().setURL('https://example.com/image.png'));

			expect(section.toJSON()).toEqual({
				type: ComponentType.Section,
				components: [{ type: ComponentType.TextDisplay, content: 'Hello world' }],
				accessory: { type: ComponentType.Thumbnail, media: { url: 'https://example.com/image.png' } },
			});
		});

		test('GIVEN section with primary button accessory THEN returns valid toJSON data', () => {
			const section = new SectionBuilder()
				.addTextDisplayComponents(new TextDisplayBuilder().setContent('Hello world'))
				.setPrimaryButtonAccessory(new PrimaryButtonBuilder().setCustomId('click_me').setLabel('Click me'));

			expect(section.toJSON()).toEqual({
				type: ComponentType.Section,
				components: [{ type: ComponentType.TextDisplay, content: 'Hello world' }],
				accessory: {
					type: ComponentType.Button,
					style: 1,
					custom_id: 'click_me',
					label: 'Click me',
				},
			});
		});

		test('GIVEN section with seconday button accessory THEN returns valid toJSON data', () => {
			const section = new SectionBuilder()
				.addTextDisplayComponents(new TextDisplayBuilder().setContent('Hello world'))
				.setSecondaryButtonAccessory(new SecondaryButtonBuilder().setCustomId('click_me').setLabel('Click me'));

			expect(section.toJSON()).toEqual({
				type: ComponentType.Section,
				components: [{ type: ComponentType.TextDisplay, content: 'Hello world' }],
				accessory: {
					type: ComponentType.Button,
					style: 2,
					custom_id: 'click_me',
					label: 'Click me',
				},
			});
		});

		test('GIVEN section with success button accessory THEN returns valid toJSON data', () => {
			const section = new SectionBuilder()
				.addTextDisplayComponents(new TextDisplayBuilder().setContent('Hello world'))
				.setSuccessButtonAccessory(new SuccessButtonBuilder().setCustomId('click_me').setLabel('Click me'));

			expect(section.toJSON()).toEqual({
				type: ComponentType.Section,
				components: [{ type: ComponentType.TextDisplay, content: 'Hello world' }],
				accessory: {
					type: ComponentType.Button,
					style: 3,
					custom_id: 'click_me',
					label: 'Click me',
				},
			});
		});

		test('GIVEN section with danger button accessory THEN returns valid toJSON data', () => {
			const section = new SectionBuilder()
				.addTextDisplayComponents(new TextDisplayBuilder().setContent('Hello world'))
				.setDangerButtonAccessory(new DangerButtonBuilder().setCustomId('click_me').setLabel('Click me'));

			expect(section.toJSON()).toEqual({
				type: ComponentType.Section,
				components: [{ type: ComponentType.TextDisplay, content: 'Hello world' }],
				accessory: {
					type: ComponentType.Button,
					style: 4,
					custom_id: 'click_me',
					label: 'Click me',
				},
			});
		});

		test('GIVEN section with primary button accessory THEN returns valid toJSON data', () => {
			const section = new SectionBuilder()
				.addTextDisplayComponents(new TextDisplayBuilder().setContent('Hello world'))
				.setLinkButtonAccessory(new LinkButtonBuilder().setURL('https://discord.js.org').setLabel('Click me'));

			expect(section.toJSON()).toEqual({
				type: ComponentType.Section,
				components: [{ type: ComponentType.TextDisplay, content: 'Hello world' }],
				accessory: {
					type: ComponentType.Button,
					style: 5,
					url: 'https://discord.js.org',
					label: 'Click me',
				},
			});
		});

		test('GIVEN section with premium button accessory THEN returns valid toJSON data', () => {
			const section = new SectionBuilder()
				.addTextDisplayComponents(new TextDisplayBuilder().setContent('Hello world'))
				.setPremiumButtonAccessory(new PremiumButtonBuilder().setSKUId('123'));

			expect(section.toJSON()).toEqual({
				type: ComponentType.Section,
				components: [{ type: ComponentType.TextDisplay, content: 'Hello world' }],
				accessory: {
					type: ComponentType.Button,
					style: 6,
					sku_id: '123',
				},
			});
		});

		test('GIVEN section with primary button accessory JSON THEN returns valid toJSON data', () => {
			const section = new SectionBuilder()
				.addTextDisplayComponents(new TextDisplayBuilder().setContent('Hello world'))
				.setPrimaryButtonAccessory({
					type: ComponentType.Button,
					style: ButtonStyle.Primary,
					custom_id: 'click_me',
					label: 'Click me',
				});

			expect(section.toJSON()).toEqual({
				type: ComponentType.Section,
				components: [{ type: ComponentType.TextDisplay, content: 'Hello world' }],
				accessory: {
					type: ComponentType.Button,
					style: 1,
					custom_id: 'click_me',
					label: 'Click me',
				},
			});
		});

		test('GIVEN section with overflow menu accessory THEN returns valid toJSON data', () => {
			const section = new SectionBuilder()
				.addTextDisplayComponents(new TextDisplayBuilder().setContent('Hello world'))
				.setOverflowMenuAccessory(
					new OverflowMenuBuilder().addGroups((group) =>
						group.addDefaultMenuActionItemComponents((item) => item.setCustomId('click_me').setLabel('Click me')),
					),
				);

			expect(section.toJSON()).toEqual({
				type: ComponentType.Section,
				components: [{ type: ComponentType.TextDisplay, content: 'Hello world' }],
				accessory: {
					type: ComponentType.OverflowMenu,
					groups: [
						{
							components: [
								{
									type: ComponentType.MenuActionItem,
									style: MenuActionItemStyle.Default,
									custom_id: 'click_me',
									label: 'Click me',
								},
							],
						},
					],
				},
			});
		});

		test('GIVEN changing accessory type THEN returns the latest accessory in toJSON', () => {
			const section = new SectionBuilder()
				.addTextDisplayComponents(new TextDisplayBuilder().setContent('Hello world'))
				.setThumbnailAccessory(new ThumbnailBuilder().setURL('https://example.com/image.png'))
				.setPrimaryButtonAccessory(new PrimaryButtonBuilder().setCustomId('click_me').setLabel('Click me'));

			expect(section.toJSON()).toEqual({
				type: ComponentType.Section,
				components: [{ type: ComponentType.TextDisplay, content: 'Hello world' }],
				accessory: {
					type: ComponentType.Button,
					style: 1,
					custom_id: 'click_me',
					label: 'Click me',
				},
			});
		});
	});
});
