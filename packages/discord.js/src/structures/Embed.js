import { embedLength } from '@discordjs/util';
import isEqual from 'fast-deep-equal';
import { createComponent } from '../util/Components.js';
import { EmbedFlagsBitField } from '../util/EmbedFlagsBitField.js';
import { EmbedMediaFlagsBitField } from '../util/EmbedMediaFlagsBitField.js';

/**
 * Represents an embed.
 */
export class Embed {
  constructor(data) {
    /**
     * The API embed data.
     *
     * @type {APIEmbed}
     * @readonly
     */
    this.data = { ...data };
  }

  /**
   * An array of fields of this embed.
   *
   * @type {Array<APIEmbedField>}
   * @readonly
   */
  get fields() {
    return this.data.fields ?? [];
  }

  /**
   * The title of this embed.
   *
   * @type {?string}
   * @readonly
   */
  get title() {
    return this.data.title ?? null;
  }

  /**
   * The description of this embed.
   *
   * @type {?string}
   * @readonly
   */
  get description() {
    return this.data.description ?? null;
  }

  /**
   * The URL of this embed.
   *
   * @type {?string}
   * @readonly
   */
  get url() {
    return this.data.url ?? null;
  }

  /**
   * The color of this embed.
   *
   * @type {?number}
   * @readonly
   */
  get color() {
    return this.data.color ?? null;
  }

  /**
   * The timestamp of this embed. This is in an ISO 8601 format.
   *
   * @type {?string}
   * @readonly
   */
  get timestamp() {
    return this.data.timestamp ?? null;
  }

  /**
   * The flags of this embed.
   *
   * @type {Readonly<EmbedFlagsBitField>}
   * @readonly
   */
  get flags() {
    return new EmbedFlagsBitField(this.data.flags ?? 0).freeze();
  }

  /**
   * @typedef {Object} EmbedAssetData
   * @property {string} url The URL of the image
   * @property {?string} proxyURL The proxy URL of the image
   * @property {?number} height The height of the image
   * @property {?number} width The width of the image
   * @property {?string} contentType The media type of the image
   * @property {?string} placeholder The thumbhash placeholder of the image
   * @property {?number} placeholderVersion The version of the placeholder
   * @property {?string} description The description (alt text) of the image
   * @property {Readonly<EmbedMediaFlagsBitField>} flags The media flags of the image
   */

  /**
   * @typedef {Object} EmbedVideoData
   * @property {?string} url The URL of the video
   * @property {?string} proxyURL The proxy URL of the video
   * @property {?number} height The height of the video
   * @property {?number} width The width of the video
   * @property {?string} contentType The media type of the video
   * @property {?string} placeholder The thumbhash placeholder of the video
   * @property {?number} placeholderVersion The version of the placeholder
   * @property {?string} description The description (alt text) of the video
   * @property {Readonly<EmbedMediaFlagsBitField>} flags The media flags of the video
   */

  /**
   * The thumbnail of this embed.
   *
   * @type {?EmbedAssetData}
   * @readonly
   */
  get thumbnail() {
    if (!this.data.thumbnail) return null;
    return {
      url: this.data.thumbnail.url,
      proxyURL: this.data.thumbnail.proxy_url ?? null,
      height: this.data.thumbnail.height ?? null,
      width: this.data.thumbnail.width ?? null,
      contentType: this.data.thumbnail.content_type ?? null,
      placeholder: this.data.thumbnail.placeholder ?? null,
      placeholderVersion: this.data.thumbnail.placeholder_version ?? null,
      description: this.data.thumbnail.description ?? null,
      flags: new EmbedMediaFlagsBitField(this.data.thumbnail.flags ?? 0).freeze(),
    };
  }

  /**
   * The image of this embed.
   *
   * @type {?EmbedAssetData}
   * @readonly
   */
  get image() {
    if (!this.data.image) return null;
    return {
      url: this.data.image.url,
      proxyURL: this.data.image.proxy_url ?? null,
      height: this.data.image.height ?? null,
      width: this.data.image.width ?? null,
      contentType: this.data.image.content_type ?? null,
      placeholder: this.data.image.placeholder ?? null,
      placeholderVersion: this.data.image.placeholder_version ?? null,
      description: this.data.image.description ?? null,
      flags: new EmbedMediaFlagsBitField(this.data.image.flags ?? 0).freeze(),
    };
  }

  /**
   * The video of this embed.
   *
   * @type {?EmbedVideoData}
   * @readonly
   */
  get video() {
    if (!this.data.video) return null;
    return {
      url: this.data.video.url ?? null,
      proxyURL: this.data.video.proxy_url ?? null,
      height: this.data.video.height ?? null,
      width: this.data.video.width ?? null,
      contentType: this.data.video.content_type ?? null,
      placeholder: this.data.video.placeholder ?? null,
      placeholderVersion: this.data.video.placeholder_version ?? null,
      description: this.data.video.description ?? null,
      flags: new EmbedMediaFlagsBitField(this.data.video.flags ?? 0).freeze(),
    };
  }

  /**
   * @typedef {Object} EmbedAudioData
   * @property {?string} url The URL of the audio
   * @property {?string} proxyURL The proxy URL of the audio
   * @property {?string} contentType The media type of the audio
   * @property {?string} description The description of the audio
   */

  /**
   * The audio of this embed.
   *
   * @type {?EmbedAudioData}
   * @readonly
   */
  get audio() {
    if (!this.data.audio) return null;
    return {
      url: this.data.audio.url ?? null,
      proxyURL: this.data.audio.proxy_url ?? null,
      contentType: this.data.audio.content_type ?? null,
      description: this.data.audio.description ?? null,
    };
  }

  /**
   * @typedef {Object} EmbedAuthorData
   * @property {string} name The name of the author
   * @property {?string} url The URL of the author
   * @property {?string} iconURL The icon URL of the author
   * @property {?string} proxyIconURL The proxy icon URL of the author
   */

  /**
   * The author of this embed.
   *
   * @type {?EmbedAuthorData}
   * @readonly
   */
  get author() {
    if (!this.data.author) return null;
    return {
      name: this.data.author.name,
      url: this.data.author.url ?? null,
      iconURL: this.data.author.icon_url ?? null,
      proxyIconURL: this.data.author.proxy_icon_url ?? null,
    };
  }

  /**
   * The provider of this embed.
   *
   * @type {?APIEmbedProvider}
   * @readonly
   */
  get provider() {
    return this.data.provider ?? null;
  }

  /**
   * @typedef {Object} EmbedFooterData
   * @property {string} text The text of the footer
   * @property {?string} iconURL The URL of the icon
   * @property {?string} proxyIconURL The proxy URL of the icon
   */

  /**
   * The footer of this embed.
   *
   * @type {?EmbedFooterData}
   * @readonly
   */
  get footer() {
    if (!this.data.footer) return null;
    return {
      text: this.data.footer.text,
      iconURL: this.data.footer.icon_url ?? null,
      proxyIconURL: this.data.footer.proxy_icon_url ?? null,
    };
  }

  /**
   * The components that make up this embed. Only present on
   * {@link https://docs.discord.com/developers/link-previews/component-embeds component embeds}.
   *
   * @type {ContainerComponent[]}
   * @readonly
   */
  get components() {
    return this.data.components?.map(component => createComponent(component)) ?? [];
  }

  /**
   * The accumulated length for the embed title, description, fields, footer text, and author name.
   *
   * @type {number}
   * @readonly
   */
  get length() {
    return embedLength(this.data);
  }

  /**
   * The hex color of this embed.
   *
   * @type {?string}
   * @readonly
   */
  get hexColor() {
    return typeof this.data.color === 'number'
      ? `#${this.data.color.toString(16).padStart(6, '0')}`
      : (this.data.color ?? null);
  }

  /**
   * Returns the API-compatible JSON for this embed.
   *
   * @returns {APIEmbed}
   */
  toJSON() {
    return { ...this.data };
  }

  /**
   * Whether the given embeds are equal.
   *
   * @param {Embed|APIEmbed} other The embed to compare against
   * @returns {boolean}
   */
  equals(other) {
    if (other instanceof Embed) {
      return isEqual(this.data, other.data);
    }

    return (
      this.data.author?.icon_url === other.author?.icon_url &&
      this.data.author?.name === other.author?.name &&
      this.data.author?.url === other.author?.url &&
      this.color === (other.color ?? null) &&
      this.description === (other.description ?? null) &&
      this.data.footer?.icon_url === other.footer?.icon_url &&
      this.data.footer?.text === other.footer?.text &&
      this.data.image?.url === other.image?.url &&
      this.flags.bitfield === (other.flags ?? 0) &&
      this.data.thumbnail?.url === other.thumbnail?.url &&
      (this.timestamp && Date.parse(this.timestamp)) === (other.timestamp ? Date.parse(other.timestamp) : null) &&
      this.title === (other.title ?? null) &&
      this.url === (other.url ?? null) &&
      this.data.video?.url === other.video?.url &&
      this.data.audio?.url === other.audio?.url &&
      isEqual(this.fields, other.fields?.map(field => ({ ...field, inline: field.inline ?? false })) ?? []) &&
      isEqual(this.provider, other.provider ?? null)
    );
  }
}
