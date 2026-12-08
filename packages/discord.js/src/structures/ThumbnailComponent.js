import { Component } from './Component.js';
import { UnfurledMediaItem } from './UnfurledMediaItem.js';

/**
 * Represents a thumbnail component
 *
 * @extends {Component}
 */
export class ThumbnailComponent extends Component {
  constructor({ media, ...data }) {
    super(data);

    /**
     * The media associated with this thumbnail
     *
     * @type {UnfurledMediaItem}
     * @readonly
     */
    this.media = new UnfurledMediaItem(media);
  }

  /**
   * The description of this thumbnail
   *
   * @type {?string}
   * @readonly
   */
  get description() {
    return this.data.description ?? null;
  }

  /**
   * Whether this thumbnail is spoilered
   *
   * @type {boolean}
   * @readonly
   */
  get spoiler() {
    return this.data.spoiler ?? false;
  }

  /**
   * The size of this thumbnail
   *
   * @type {ThumbnailSize}
   * @readonly
   */
  get size() {
    // oxlint-disable-next-line no-warning-comments -- will remove once dapi types gets the change
    return this.data.size ?? 0; // TODO: ThumbnailSize.LargeResponsive from discord-api-types
  }

  /**
   * Returns the API-compatible JSON for this component
   *
   * @returns {APIThumbnailComponent}
   */
  toJSON() {
    return { ...this.data, media: this.media.toJSON() };
  }
}
