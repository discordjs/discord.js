import { UnfurledMediaItemContentScanMetadataFlags } from 'discord-api-types/v10';
import { BitField } from './BitField.js';

/**
 * Data structure that makes it easy to interact with a {@link UnfurledMediaItemContentScanMetadata#flags} bitfield.
 */
export class UnfurledMediaItemContentScanMetadataFlagsBitField extends BitField<
	keyof typeof UnfurledMediaItemContentScanMetadataFlags
> {
	/**
	 * Numeric unfurled media item content scan metadata flags.
	 */
	public static override readonly Flags = UnfurledMediaItemContentScanMetadataFlags;

	public override toJSON() {
		return super.toJSON(true);
	}
}
