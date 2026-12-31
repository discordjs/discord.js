import type { APIEmbedAudio } from 'discord-api-types/v10';
import { Structure } from '../../Structure.js';
import { kData } from '../../utils/symbols.js';
import type { Partialize } from '../../utils/types.js';

/**
 * Represents audio data in an embed on a message.
 *
 * @typeParam Omitted - Specify the properties that will not be stored in the raw data field as a union, implement via `DataTemplate`
 */
export class EmbedAudio<Omitted extends keyof APIEmbedAudio | '' = ''> extends Structure<APIEmbedAudio, Omitted> {
	/**
	 * @param data - The raw data received from the API for the embed audio
	 */
	public constructor(data: Partialize<APIEmbedAudio, Omitted>) {
		super(data);
	}

	/**
	 * The media type of the audio
	 */
	public get contentType() {
		return this[kData].content_type;
	}

	/**
	 * The description of the audio
	 */
	public get description() {
		return this[kData].description;
	}

	/**
	 * A proxied URL of the audio
	 */
	public get proxyURL() {
		return this[kData].proxy_url;
	}

	/**
	 * The source URL of the audio
	 */
	public get url() {
		return this[kData].url;
	}
}
