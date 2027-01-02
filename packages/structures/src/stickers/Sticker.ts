import { DiscordSnowflake } from '@sapphire/snowflake';
import {
	CDNRoutes,
	ImageFormat,
	RouteBases,
	StickerFormatType,
	type APISticker,
	type StickerFormat,
} from 'discord-api-types/v10';
import { Structure } from '../Structure.js';
import { kData } from '../utils/symbols.js';
import { isEnumValue, isFieldSet, isIdSet } from '../utils/type-guards.js';
import type { Partialize } from '../utils/types.js';

export const StickerFormatExtensionMap = {
	[StickerFormatType.PNG]: ImageFormat.PNG,
	[StickerFormatType.APNG]: ImageFormat.PNG,
	[StickerFormatType.Lottie]: ImageFormat.Lottie,
	[StickerFormatType.GIF]: ImageFormat.GIF,
} satisfies Record<StickerFormatType, StickerFormat>;

/**
 * Represents a sticker on Discord.
 *
 * @typeParam Omitted - Specify the properties that will not be stored in the raw data field as a union, implement via `DataTemplate`
 * @remarks has substructure `User` which needs to be instantiated and stored by an extending class using it
 */
export class Sticker<Omitted extends keyof APISticker | '' = ''> extends Structure<APISticker, Omitted> {
	/**
	 * The template used for removing data from the raw data stored for each Sticker.
	 */
	public static override DataTemplate: Partial<APISticker> = {};

	/**
	 * @param data - The raw data received from the API for the sticker
	 */
	public constructor(data: Partialize<APISticker, Omitted>) {
		super(data);
	}

	/**
	 * The id of the sticker
	 */
	public get id() {
		return this[kData].id;
	}

	/**
	 * The id of the pack this standard sticker is from
	 */
	public get packId() {
		return this[kData].pack_id;
	}

	/**
	 * The name of the sticker
	 */
	public get name() {
		return this[kData].name;
	}

	/**
	 * The format type of the sticker
	 */
	public get formatType() {
		return this[kData].format_type;
	}

	/**
	 * Whether this guild sticker can be used, may be false due to loss of Server Boosts
	 */
	public get available() {
		return this[kData].available;
	}

	/**
	 * The id of the guild that owns this sticker
	 */
	public get guildId() {
		return this[kData].guild_id;
	}

	/**
	 * The description of the sticker
	 */
	public get description() {
		return this[kData].description;
	}

	/**
	 * The autocomplete/suggestion tags for the sticker
	 */
	public get tags() {
		return this[kData].tags;
	}

	/**
	 * The sort order of this standard sticker within its pack
	 */
	public get sortValue() {
		return this[kData].sort_value;
	}

	/**
	 * The type of this sticker
	 */
	public get type() {
		return this[kData].type;
	}

	/**
	 * Get the URL to the sticker
	 */
	public get url() {
		return isIdSet(this[kData].id) &&
			isFieldSet(this[kData], 'format_type', 'number') &&
			isEnumValue(this[kData].format_type, StickerFormatType)
			? `${this[kData].format_type === StickerFormatType.GIF ? RouteBases.media : RouteBases.cdn}${CDNRoutes.sticker(this[kData].id.toString(), StickerFormatExtensionMap[this[kData].format_type])}`
			: null;
	}

	/**
	 * The timestamp the sticker was created at
	 */
	public get createdTimestamp() {
		return isIdSet(this.id) ? DiscordSnowflake.timestampFrom(this.id) : null;
	}

	/**
	 * The time the sticker was created at
	 */
	public get createdDate() {
		const createdTimestamp = this.createdTimestamp;
		return createdTimestamp ? new Date(createdTimestamp) : null;
	}
}
