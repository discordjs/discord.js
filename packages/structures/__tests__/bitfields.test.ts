import {
	AttachmentFlags,
	ChannelFlags,
	MessageFlags,
	PermissionFlagsBits,
	SKUFlags,
	UnfurledMediaItemFlags,
} from 'discord-api-types/v10';
import { describe, expect, test } from 'vitest';
import {
	AttachmentFlagsBitField,
	ChannelFlagsBitField,
	MessageFlagsBitField,
	PermissionsBitField,
	SKUFlagsBitField,
	UnfurledMediaItemFlagsBitField,
} from '../src/bitfields/index.js';
import { UnfurledMediaItem } from '../src/messages/components/UnfurledMediaItem.js';

describe('BitField', () => {
	describe('named flags from numeric enums', () => {
		test('resolve returns a bigint for a flag name', () => {
			expect(AttachmentFlagsBitField.resolve('IsClip')).toBe(BigInt(AttachmentFlags.IsClip));
			expect(ChannelFlagsBitField.resolve('Pinned')).toBe(BigInt(ChannelFlags.Pinned));
			expect(MessageFlagsBitField.resolve('Ephemeral')).toBe(BigInt(MessageFlags.Ephemeral));
			expect(SKUFlagsBitField.resolve('Available')).toBe(BigInt(SKUFlags.Available));
			expect(UnfurledMediaItemFlagsBitField.resolve('IsAnimated')).toBe(BigInt(UnfurledMediaItemFlags.IsAnimated));
		});

		test('resolve returns a bigint for a flag whose value is 0', () => {
			expect(MessageFlagsBitField.resolve('None')).toBe(0n);
			expect(new MessageFlagsBitField('None').bitField).toBe(0n);
		});

		test('resolve accepts flag names in arrays', () => {
			expect(MessageFlagsBitField.resolve(['Crossposted', 'Ephemeral'])).toBe(65n);
			expect(MessageFlagsBitField.resolve(['Crossposted', ['Ephemeral', 4], 8n, '2'])).toBe(79n);
		});

		test('constructor stores a bigint', () => {
			expect(new MessageFlagsBitField('Ephemeral').bitField).toBe(64n);
			expect(new MessageFlagsBitField(['Crossposted', 'Ephemeral']).bitField).toBe(65n);
		});

		test('has', () => {
			const flags = new MessageFlagsBitField(MessageFlags.Ephemeral | MessageFlags.Crossposted);

			expect(flags.has('Ephemeral')).toBe(true);
			expect(flags.has('Loading')).toBe(false);
			expect(flags.has(['Ephemeral', 'Crossposted'])).toBe(true);
			expect(flags.has(['Ephemeral', 'Loading'])).toBe(false);
		});

		test('any', () => {
			const flags = new MessageFlagsBitField(MessageFlags.Ephemeral);

			expect(flags.any('Ephemeral')).toBe(true);
			expect(flags.any('Loading')).toBe(false);
			expect(flags.any(['Ephemeral', 'Loading'])).toBe(true);
		});

		test('add', () => {
			expect(new MessageFlagsBitField().add('Ephemeral', ['Crossposted']).bitField).toBe(65n);
			expect(new MessageFlagsBitField(1).freeze().add('Ephemeral').bitField).toBe(65n);
		});

		test('remove', () => {
			expect(new MessageFlagsBitField(65).remove('Ephemeral').bitField).toBe(1n);
			expect(new MessageFlagsBitField(65).freeze().remove(['Ephemeral', 'Crossposted']).bitField).toBe(0n);
		});

		test('equals and missing', () => {
			expect(new MessageFlagsBitField(64).equals('Ephemeral')).toBe(true);
			expect(new MessageFlagsBitField(64).missing(['Ephemeral', 'Loading'])).toEqual(['Loading']);
		});

		test('flags of a structure', () => {
			const mediaItem = new UnfurledMediaItem({
				url: 'https://example.com/image.gif',
				flags: UnfurledMediaItemFlags.IsAnimated,
			});

			expect(mediaItem.flags!.has('IsAnimated')).toBe(true);
		});
	});

	describe('named flags with bigint values', () => {
		test('resolve returns the flag value', () => {
			expect(PermissionsBitField.resolve('ManageGuild')).toBe(PermissionFlagsBits.ManageGuild);
			expect(PermissionsBitField.resolve(['ManageGuild', 'BanMembers'])).toBe(
				PermissionFlagsBits.ManageGuild | PermissionFlagsBits.BanMembers,
			);
		});

		test('has, any, add and remove', () => {
			const permissions = new PermissionsBitField('ManageGuild');

			expect(permissions.has('ManageGuild')).toBe(true);
			expect(permissions.any(['BanMembers', 'ManageGuild'])).toBe(true);
			expect(permissions.add('BanMembers').bitField).toBe(
				PermissionFlagsBits.ManageGuild | PermissionFlagsBits.BanMembers,
			);
			expect(permissions.remove('ManageGuild').bitField).toBe(PermissionFlagsBits.BanMembers);
		});
	});

	describe('numeric and bigint inputs', () => {
		test.each([64, 64n, '64'] as const)('%o', (bit) => {
			expect(MessageFlagsBitField.resolve(bit)).toBe(64n);
			expect(new MessageFlagsBitField(bit).bitField).toBe(64n);
			expect(new MessageFlagsBitField(bit).has(bit)).toBe(true);
			expect(new MessageFlagsBitField(bit).any(bit)).toBe(true);
			expect(new MessageFlagsBitField(1).add(bit).bitField).toBe(65n);
			expect(new MessageFlagsBitField(65).remove(bit).bitField).toBe(1n);
		});
	});

	test('invalid names throw', () => {
		// @ts-expect-error Invalid flag name
		expect(() => new MessageFlagsBitField('NotAFlag')).toThrow('BitFieldInvalid: "NotAFlag"');
		// @ts-expect-error Invalid flag name
		expect(() => new MessageFlagsBitField().has(['Ephemeral', 'NotAFlag'])).toThrow('BitFieldInvalid: "NotAFlag"');
		// @ts-expect-error Invalid flag name
		expect(() => new PermissionsBitField('NotAFlag')).toThrow('BitFieldInvalid: "NotAFlag"');
	});
});
