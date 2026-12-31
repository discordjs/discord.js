'use strict';

const { UnfurledMediaItemContentScanMetadataFlags } = require('discord-api-types/v10');
const BitField = require('./BitField');

/**
 * Data structure that makes it easy to interact with the flags of an {@link UnfurledMediaItem#contentScanMetadata}.
 * @extends {BitField}
 */
class UnfurledMediaItemContentScanMetadataFlagsBitField extends BitField {
  /**
   * Numeric unfurled media item content scan metadata flags.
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

exports.UnfurledMediaItemContentScanMetadataFlagsBitField = UnfurledMediaItemContentScanMetadataFlagsBitField;
