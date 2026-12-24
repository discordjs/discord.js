import type {
	UnfurledMediaItemContentScanMetadata as APIUnfurledMediaItemContentScanMetadata,
	UnfurledMediaItemContentScanMetadataFlags,
} from 'discord-api-types/v10';
import { UnfurledMediaItemContentScanMetadataFlagsBitField } from '../../bitfields/UnfurledMediaItemContentScanMetadataFlagsBitField.js';
import { Structure } from '../../Structure.js';
import { kData } from '../../utils/symbols.js';
import { isFieldSet } from '../../utils/type-guards.js';
import type { Partialize } from '../../utils/types.js';

/**
 * Represents the content scan metadata of a media item in a component on a message.
 *
 * @typeParam Omitted - Specify the properties that will not be stored in the raw data field as a union, implement via `DataTemplate`
 */
export class UnfurledMediaItemContentScanMetadata<
	Omitted extends keyof APIUnfurledMediaItemContentScanMetadata | '' = '',
> extends Structure<APIUnfurledMediaItemContentScanMetadata, Omitted> {
	/**
	 * The template used for removing data from the raw data stored for each UnfurledMediaItemContentScanMetadata.
	 */
	public static override readonly DataTemplate: Partial<APIUnfurledMediaItemContentScanMetadata> = {};

	/**
	 * @param data - The raw data received from the API for the content scan metadata
	 */
	public constructor(data: Partialize<APIUnfurledMediaItemContentScanMetadata, Omitted>) {
		super(data);
	}

	/**
	 * Content scan metadata flags combined as a bitfield
	 */
	public get flags() {
		return isFieldSet(this[kData], 'flags', 'number')
			? new UnfurledMediaItemContentScanMetadataFlagsBitField(
					this[kData].flags as UnfurledMediaItemContentScanMetadataFlags,
				)
			: null;
	}
}
