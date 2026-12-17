import { UnfurledMediaItemContentScanMetadataFlags } from 'discord-api-types/v10';
import { BitField } from './BitField.js';

/**
 * Data structure that makes it easy to interact with the flags of an {@link UnfurledMediaItem#contentScanMetadata}.
 *
 * @extends {BitField}
 */
export class UnfurledMediaItemContentScanMetadataFlagsBitField extends BitField {
  /**
   * Numeric unfurled media item content scan metadata flags.
   *
   * @type {UnfurledMediaItemContentScanMetadataFlags}
   * @memberof UnfurledMediaItemContentScanMetadataFlagsBitField
   */
  static Flags = UnfurledMediaItemContentScanMetadataFlags;
}

/**
 * @name UnfurledMediaItemContentScanMetadataFlagsBitField
 * @kind constructor
 * @memberof UnfurledMediaItemContentScanMetadataFlagsBitField
 * @param {BitFieldResolvable} [bits=0] Bit(s) to read from
 */
