'use strict';

const { ThumbnailSize } = require('discord-api-types/v10');
const Component = require('./Component');
const UnfurledMediaItem = require('./UnfurledMediaItem');

/**
 * Represents a thumbnail component
 * @extends {Component}
 */
class ThumbnailComponent extends Component {
  constructor({ media, ...data }) {
    super(data);

    /**
     * The media associated with this thumbnail
     * @type {UnfurledMediaItem}
     * @readonly
     */
    this.media = new UnfurledMediaItem(media);
  }

  /**
   * The description of this thumbnail
   * @type {?string}
   * @readonly
   */
  get description() {
    return this.data.description ?? null;
  }

  /**
   * Whether this thumbnail is spoilered
   * @type {boolean}
   * @readonly
   */
  get spoiler() {
    return this.data.spoiler ?? false;
  }

  /**
   * The size of this thumbnail
   * @type {ThumbnailSize}
   * @readonly
   */
  get size() {
    return this.data.size ?? ThumbnailSize.LargeResponsive;
  }

  /**
   * Returns the API-compatible JSON for this component
   * @returns {APIThumbnailComponent}
   */
  toJSON() {
    return { ...this.data, media: this.media.toJSON() };
  }
}

module.exports = ThumbnailComponent;
