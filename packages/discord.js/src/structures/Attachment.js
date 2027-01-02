import { Collection } from '@discordjs/collection';
import { AttachmentFlags } from 'discord-api-types/v10';
import { AttachmentFlagsBitField } from '../util/AttachmentFlagsBitField.js';
import { flatten } from '../util/Flatten.js';
import { Base } from './Base.js';
import { ClipApplication } from './ClipApplication.js';

/**
 * @typedef {Object} AttachmentPayload
 * @property {Stream|BufferResolvable} attachment The attachment in this payload
 * @property {string} [name] The name of the attachment
 * @property {string} [description] The description of the attachment
 * @property {title} [title] The title of the attachment
 * @property {string} [waveform] The base64 encoded byte array representing a sampled waveform (from voice message attachments)
 * @property {number} [duration] The duration of the attachment in seconds (from voice message attachments)
 * @property {boolean} [spoiler] Whether the attachment should be marked as a spoiler
 */

/**
 * Represents an attachment
 *
 * @extends {Base}
 */
export class Attachment extends Base {
  constructor(client, data) {
    super(client);

    this.attachment = data.url;
    /**
     * The name of this attachment
     *
     * @type {string}
     */
    this.name = data.filename;
    this._patch(data);
  }

  _patch(data) {
    /**
     * The attachment's id
     *
     * @type {Snowflake}
     */
    this.id = data.id;

    if ('size' in data) {
      /**
       * The size of this attachment in bytes
       *
       * @type {number}
       */
      this.size = data.size;
    }

    if ('url' in data) {
      /**
       * The URL to this attachment
       *
       * @type {string}
       */
      this.url = data.url;
    }

    if ('proxy_url' in data) {
      /**
       * The Proxy URL to this attachment
       *
       * @type {string}
       */
      this.proxyURL = data.proxy_url;
    }

    if ('height' in data) {
      /**
       * The height of this attachment (if an image or video)
       *
       * @type {?number}
       */
      this.height = data.height;
    } else {
      this.height ??= null;
    }

    if ('width' in data) {
      /**
       * The width of this attachment (if an image or video)
       *
       * @type {?number}
       */
      this.width = data.width;
    } else {
      this.width ??= null;
    }

    if ('content_type' in data) {
      /**
       * The media (MIME) type of this attachment
       *
       * @type {?string}
       * @see {@link https://developer.mozilla.org/docs/Web/HTTP/Basics_of_HTTP/MIME_types/Common_types}
       */
      this.contentType = data.content_type;
    } else {
      this.contentType ??= null;
    }

    if ('description' in data) {
      /**
       * The description (alt text) of this attachment
       *
       * @type {?string}
       */
      this.description = data.description;
    } else {
      this.description ??= null;
    }

    /**
     * Whether this attachment is ephemeral
     *
     * @type {boolean}
     */
    this.ephemeral = data.ephemeral ?? false;

    if ('duration_secs' in data) {
      /**
       * The duration of this attachment in seconds
       * <info>This will only be available if the attachment is the audio file from a voice message.</info>
       *
       * @type {?number}
       */
      this.duration = data.duration_secs;
    } else {
      this.duration ??= null;
    }

    if ('waveform' in data) {
      /**
       * The base64 encoded byte array representing a sampled waveform
       * <info>This will only be available if this attachment is the audio file from a voice message.</info>
       *
       * @type {?string}
       */
      this.waveform = data.waveform;
    } else {
      this.waveform ??= null;
    }

    if ('flags' in data) {
      /**
       * The flags of this attachment
       *
       * @type {Readonly<AttachmentFlagsBitField>}
       */
      this.flags = new AttachmentFlagsBitField(data.flags).freeze();
    } else {
      this.flags ??= new AttachmentFlagsBitField().freeze();
    }

    if ('title' in data) {
      /**
       * The title of this attachment
       * <info>This will only be available if the attachment name contains special characters.</info>
       *
       * @type {?string}
       */
      this.title = data.title;
    } else {
      this.title ??= null;
    }

    if ('placeholder' in data) {
      /**
       * The thumbhash placeholder for this attachment (if image or video)
       *
       * @type {?string}
       */
      this.placeholder = data.placeholder;
    } else {
      this.placeholder ??= null;
    }

    if ('placeholder_version' in data) {
      /**
       * The version of the placeholder (if image or video)
       *
       * @type {?number}
       */
      this.placeholderVersion = data.placeholder_version;
    } else {
      this.placeholderVersion ??= null;
    }

    if ('clip_participants' in data) {
      /**
       * For clips, the ids of the users who were in the stream
       *
       * @type {?Snowflake[]}
       */
      this.clipParticipantIds = data.clip_participants.map(rawUser => this.client.users._add(rawUser).id);
    } else {
      this.clipParticipantIds ??= null;
    }

    if ('clip_created_at' in data) {
      /**
       * For clips, the timestamp the clip was created at
       *
       * @type {?number}
       */
      this.clipCreatedTimestamp = Date.parse(data.clip_created_at);
    } else {
      this.clipCreatedTimestamp ??= null;
    }

    if ('application' in data) {
      /**
       * For clips, the application in the stream, if recognized
       *
       * @type {?ClipApplication}
       */
      this.application = data.application && new ClipApplication(this.client, data.application);
    } else {
      this.application ??= null;
    }
  }

  /**
   * For clips, the time the clip was created at
   *
   * @type {?Date}
   * @readonly
   */
  get clipCreatedAt() {
    return this.clipCreatedTimestamp && new Date(this.clipCreatedTimestamp);
  }

  /**
   * For clips, the cached users who were in the stream
   *
   * @type {?Collection<Snowflake, User>}
   * @readonly
   */
  get clipParticipants() {
    if (!this.clipParticipantIds) return null;

    const participants = new Collection();
    for (const id of this.clipParticipantIds) {
      const user = this.client.users.cache.get(id);
      if (user) participants.set(id, user);
    }

    return participants;
  }

  /**
   * Whether or not this attachment has been marked as a spoiler
   *
   * @type {boolean}
   * @readonly
   */
  get spoiler() {
    return this.flags.has(AttachmentFlags.IsSpoiler);
  }

  toJSON() {
    return flatten(this);
  }
}
