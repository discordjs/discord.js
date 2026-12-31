import { InviteFlags } from 'discord-api-types/v10';
import { BitField } from './BitField.js';

/**
 * Data structure that makes it easy to interact with an {@link discord-api-types/v10#InviteFlags} bitfield.
 */
export class InviteFlagsBitField extends BitField<keyof typeof InviteFlags> {
	/**
	 * Numeric invite flags.
	 */
	public static override readonly Flags = InviteFlags;

	public override toJSON() {
		return super.toJSON(true);
	}
}
