import { EmbedMediaFlags } from 'discord-api-types/v10';
import { BitField } from './BitField.js';

/**
 * Data structure that makes it easy to interact with embed media flags bitfields,
 * as used on embed images, videos, and thumbnails.
 *
 * @extends {BitField}
 */
export class EmbedMediaFlagsBitField extends BitField {
  /**
   * Numeric embed media flags.
   *
   * @type {EmbedMediaFlags}
   * @memberof EmbedMediaFlagsBitField
   */
  static Flags = EmbedMediaFlags;
}

/**
 * @name EmbedMediaFlagsBitField
 * @kind constructor
 * @memberof EmbedMediaFlagsBitField
 * @param {BitFieldResolvable} [bits=0] Bit(s) to read from
 */
