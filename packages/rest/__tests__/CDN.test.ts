import { test, expect } from 'vitest';
import { CDN } from '../src/index.js';

const baseCDN = 'https://cdn-discord.com';
const baseMedia = 'https://media-discord.com';
const id = '123456';
const hash = 'abcdef';
const animatedHash = 'a_bcdef';
const defaultAvatar = 1_234 % 5;

const cdn = new CDN({ cdn: baseCDN, mediaProxy: baseMedia });

test('appAsset default', () => {
	expect(cdn.appAsset(id, hash)).toEqual(`${baseCDN}/app-assets/${id}/${hash}.webp`);
});

test('appIcon default', () => {
	expect(cdn.appIcon(id, hash)).toEqual(`${baseCDN}/app-icons/${id}/${hash}.webp`);
});

test('avatar default', () => {
	expect(cdn.avatar(id, hash)).toEqual(`${baseCDN}/avatars/${id}/${hash}.webp`);
});

test('avatar dynamic-animated', () => {
	expect(cdn.avatar(id, animatedHash)).toEqual(`${baseCDN}/avatars/${id}/${animatedHash}.webp?animated=true`);
});

test('avatar dynamic-not-animated', () => {
	expect(cdn.avatar(id, hash)).toEqual(`${baseCDN}/avatars/${id}/${hash}.webp`);
});

test('avatar with AVIF format', () => {
	expect(cdn.avatar(id, hash, { extension: 'avif' })).toEqual(`${baseCDN}/avatars/${id}/${hash}.avif`);
});

test('animated AVIF avatar', () => {
	expect(cdn.avatar(id, animatedHash, { extension: 'avif' })).toEqual(
		`${baseCDN}/avatars/${id}/${animatedHash}.avif?animated=true`,
	);
});

test('forced static AVIF avatar', () => {
	expect(cdn.avatar(id, animatedHash, { extension: 'avif', forceStatic: true })).toEqual(
		`${baseCDN}/avatars/${id}/${animatedHash}.avif`,
	);
});

test('avatar decoration preset default', () => {
	expect(cdn.avatarDecoration(hash)).toEqual(`${baseCDN}/avatar-decoration-presets/${hash}.webp`);
});

test('avatar decoration preset dynamic-animated', () => {
	expect(cdn.avatarDecoration(animatedHash)).toEqual(
		`${baseCDN}/avatar-decoration-presets/${animatedHash}.webp?animated=true`,
	);
});

test('forced static avatar decoration preset with options', () => {
	expect(cdn.avatarDecoration(animatedHash, { extension: 'avif', forceStatic: true, size: 128 })).toEqual(
		`${baseCDN}/avatar-decoration-presets/${animatedHash}.avif?size=128`,
	);
});

test('banner default', () => {
	expect(cdn.banner(id, hash)).toEqual(`${baseCDN}/banners/${id}/${hash}.webp`);
});

test('channelIcon default', () => {
	expect(cdn.channelIcon(id, hash)).toEqual(`${baseCDN}/channel-icons/${id}/${hash}.webp`);
});

test('defaultAvatar default', () => {
	expect(cdn.defaultAvatar(defaultAvatar)).toEqual(`${baseCDN}/embed/avatars/${defaultAvatar}.png`);
});

test('discoverySplash default', () => {
	expect(cdn.discoverySplash(id, hash)).toEqual(`${baseCDN}/discovery-splashes/${id}/${hash}.webp`);
});

test('emoji', () => {
	expect(cdn.emoji(id)).toEqual(`${baseCDN}/emojis/${id}.webp`);
});

test('emoji animated', () => {
	expect(cdn.emoji(id, { animated: true })).toEqual(`${baseCDN}/emojis/${id}.webp?animated=true`);
});

test('animated AVIF emoji', () => {
	expect(cdn.emoji(id, { extension: 'avif', animated: true })).toEqual(`${baseCDN}/emojis/${id}.avif?animated=true`);
});

test('emoji with GIF format', () => {
	expect(cdn.emoji(id, { extension: 'gif' })).toEqual(`${baseCDN}/emojis/${id}.gif`);
});

test('guildMemberAvatar default', () => {
	expect(cdn.guildMemberAvatar(id, id, hash)).toEqual(`${baseCDN}/guilds/${id}/users/${id}/avatars/${hash}.webp`);
});

test('guildMemberAvatar dynamic-animated', () => {
	expect(cdn.guildMemberAvatar(id, id, animatedHash)).toEqual(
		`${baseCDN}/guilds/${id}/users/${id}/avatars/${animatedHash}.webp?animated=true`,
	);
});

test('guildMemberAvatar dynamic-not-animated', () => {
	expect(cdn.guildMemberAvatar(id, id, hash)).toEqual(`${baseCDN}/guilds/${id}/users/${id}/avatars/${hash}.webp`);
});

test('guildMemberBanner default', () => {
	expect(cdn.guildMemberBanner(id, id, hash)).toEqual(`${baseCDN}/guilds/${id}/users/${id}/banners/${hash}.webp`);
});

test('guildMemberBanner dynamic-animated', () => {
	expect(cdn.guildMemberBanner(id, id, animatedHash)).toEqual(
		`${baseCDN}/guilds/${id}/users/${id}/banners/${animatedHash}.webp?animated=true`,
	);
});

test('guildMemberBanner dynamic-not-animated', () => {
	expect(cdn.guildMemberBanner(id, id, hash)).toEqual(`${baseCDN}/guilds/${id}/users/${id}/banners/${hash}.webp`);
});

test('guildScheduledEventCover default', () => {
	expect(cdn.guildScheduledEventCover(id, hash)).toEqual(`${baseCDN}/guild-events/${id}/${hash}.webp`);
});

test('icon default', () => {
	expect(cdn.icon(id, hash)).toEqual(`${baseCDN}/icons/${id}/${hash}.webp`);
});

test('icon dynamic-animated', () => {
	expect(cdn.icon(id, animatedHash)).toEqual(`${baseCDN}/icons/${id}/${animatedHash}.webp?animated=true`);
});

test('icon dynamic-not-animated', () => {
	expect(cdn.icon(id, hash)).toEqual(`${baseCDN}/icons/${id}/${hash}.webp`);
});

test('role icon default', () => {
	expect(cdn.roleIcon(id, hash)).toEqual(`${baseCDN}/role-icons/${id}/${hash}.webp`);
});

test('splash default', () => {
	expect(cdn.splash(id, hash)).toEqual(`${baseCDN}/splashes/${id}/${hash}.webp`);
});

test('sticker default', () => {
	expect(cdn.sticker(id)).toEqual(`${baseCDN}/stickers/${id}.png`);
});

test('sticker GIF', () => {
	expect(cdn.sticker(id, 'gif')).toEqual(`${baseMedia}/stickers/${id}.gif`);
});

test('sticker rejects AVIF', () => {
	// @ts-expect-error: Stickers do not support AVIF.
	expect(() => cdn.sticker(id, 'avif')).toThrow(RangeError);
});

test('stickerPackBanner default', () => {
	expect(cdn.stickerPackBanner(id)).toEqual(`${baseCDN}/app-assets/710982414301790216/store/${id}.webp`);
});

test('teamIcon default', () => {
	expect(cdn.teamIcon(id, hash)).toEqual(`${baseCDN}/team-icons/${id}/${hash}.webp`);
});

test('soundboardSound', () => {
	expect(cdn.soundboardSound(id)).toEqual(`${baseCDN}/soundboard-sounds/${id}`);
});

test('guildTagBadge', () => {
	expect(cdn.guildTagBadge(id, hash)).toEqual(`${baseCDN}/guild-tag-badges/${id}/${hash}.webp`);
});

test('makeURL throws on invalid size', () => {
	expect(() => cdn.avatar(id, animatedHash, { size: 5 })).toThrow(RangeError);
});

test('makeURL throws on invalid extension', () => {
	// @ts-expect-error: Invalid extension
	expect(() => cdn.avatar(id, animatedHash, { extension: 'tif', forceStatic: true })).toThrow(RangeError);
});

test('makeURL valid size', () => {
	expect(cdn.avatar(id, animatedHash, { size: 512 })).toEqual(
		`${baseCDN}/avatars/${id}/${animatedHash}.webp?animated=true&size=512`,
	);
});

test('GIF-capable routes accept gif extension', () => {
	expect(cdn.avatar(id, animatedHash, { extension: 'gif' })).toEqual(
		`${baseCDN}/avatars/${id}/${animatedHash}.gif?animated=true`,
	);
	expect(cdn.banner(id, animatedHash, { extension: 'gif' })).toEqual(
		`${baseCDN}/banners/${id}/${animatedHash}.gif?animated=true`,
	);
	expect(cdn.guildMemberAvatar(id, id, animatedHash, { extension: 'gif' })).toEqual(
		`${baseCDN}/guilds/${id}/users/${id}/avatars/${animatedHash}.gif?animated=true`,
	);
	expect(cdn.guildMemberBanner(id, id, animatedHash, { extension: 'gif' })).toEqual(
		`${baseCDN}/guilds/${id}/users/${id}/banners/${animatedHash}.gif?animated=true`,
	);
	expect(cdn.icon(id, animatedHash, { extension: 'gif' })).toEqual(
		`${baseCDN}/icons/${id}/${animatedHash}.gif?animated=true`,
	);
});

test('non-GIF routes reject gif extension', () => {
	// @ts-expect-error: App assets do not support GIF.
	expect(() => cdn.appAsset(id, hash, { extension: 'gif' })).toThrow(RangeError);
	// @ts-expect-error: App icons do not support GIF.
	expect(() => cdn.appIcon(id, hash, { extension: 'gif' })).toThrow(RangeError);
	// @ts-expect-error: Avatar decorations do not support GIF.
	expect(() => cdn.avatarDecoration(hash, { extension: 'gif' })).toThrow(RangeError);
	// @ts-expect-error: Animated avatar decorations do not support GIF.
	expect(() => cdn.avatarDecoration(animatedHash, { extension: 'gif' })).toThrow(RangeError);
	// @ts-expect-error: Channel icons do not support GIF.
	expect(() => cdn.channelIcon(id, hash, { extension: 'gif' })).toThrow(RangeError);
	// @ts-expect-error: Discovery splashes do not support GIF.
	expect(() => cdn.discoverySplash(id, hash, { extension: 'gif' })).toThrow(RangeError);
	// @ts-expect-error: Role icons do not support GIF.
	expect(() => cdn.roleIcon(id, hash, { extension: 'gif' })).toThrow(RangeError);
	// @ts-expect-error: Guild splashes do not support GIF.
	expect(() => cdn.splash(id, hash, { extension: 'gif' })).toThrow(RangeError);
	// @ts-expect-error: Sticker pack banners do not support GIF.
	expect(() => cdn.stickerPackBanner(id, { extension: 'gif' })).toThrow(RangeError);
	// @ts-expect-error: Team icons do not support GIF.
	expect(() => cdn.teamIcon(id, hash, { extension: 'gif' })).toThrow(RangeError);
	// @ts-expect-error: Guild scheduled event covers do not support GIF.
	expect(() => cdn.guildScheduledEventCover(id, hash, { extension: 'gif' })).toThrow(RangeError);
	// @ts-expect-error: Guild tag badges do not support GIF.
	expect(() => cdn.guildTagBadge(id, hash, { extension: 'gif' })).toThrow(RangeError);
});
