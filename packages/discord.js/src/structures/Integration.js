import { Base } from './Base.js';
import { IntegrationApplication } from './IntegrationApplication.js';

/**
 * The information account for an integration
 *
 * @typedef {Object} IntegrationAccount
 * @property {Snowflake|string} id The id of the account
 * @property {string} name The name of the account
 */

/**
 * The type of an {@link Integration}. This can be:
 * - `twitch`
 * - `youtube`
 * - `discord`
 * - `guild_subscription`
 *
 * @typedef {string} IntegrationType
 */

/**
 * Represents a guild integration.
 *
 * @extends {Base}
 */
export class Integration extends Base {
  constructor(client, data, guild) {
    super(client);

    /**
     * The guild this integration belongs to
     *
     * @type {Guild}
     */
    this.guild = guild;

    /**
     * The integration id
     *
     * @type {Snowflake|string}
     */
    this.id = data.id;

    this._patch(data);
  }

  _patch(data) {
    if ('name' in data) {
      /**
       * The integration name
       *
       * @type {?string}
       */
      this.name = data.name;
    } else {
      this.name ??= null;
    }

    if ('type' in data) {
      /**
       * The integration type
       *
       * @type {?IntegrationType}
       */
      this.type = data.type;
    } else {
      this.type ??= null;
    }

    if ('enabled' in data) {
      /**
       * Whether this integration is enabled
       *
       * @type {?boolean}
       */
      this.enabled = data.enabled;
    } else {
      this.enabled ??= null;
    }

    if ('syncing' in data) {
      /**
       * Whether this integration is syncing
       *
       * @type {?boolean}
       */
      this.syncing = data.syncing;
    } else {
      this.syncing ??= null;
    }

    if ('role_id' in data) {
      /**
       * The role that this integration uses for subscribers
       *
       * @type {?Role}
       */
      this.role = this.guild.roles.resolve(data.role_id);
    } else {
      this.role ??= null;
    }

    if ('enable_emoticons' in data) {
      /**
       * Whether emoticons should be synced for this integration (twitch only currently)
       *
       * @type {?boolean}
       */
      this.enableEmoticons = data.enable_emoticons;
    } else {
      this.enableEmoticons ??= null;
    }

    if (data.user) {
      /**
       * The user for this integration
       *
       * @type {?User}
       */
      this.user = this.client.users._add(data.user);
    } else {
      this.user ??= null;
    }

    if ('account' in data) {
      /**
       * The account integration information
       *
       * @type {?IntegrationAccount}
       */
      this.account = data.account;
    } else {
      this.account ??= null;
    }

    if ('synced_at' in data) {
      /**
       * The timestamp at which this integration was last synced at
       *
       * @type {?number}
       */
      this.syncedTimestamp = Date.parse(data.synced_at);
    } else {
      this.syncedTimestamp ??= null;
    }

    if ('subscriber_count' in data) {
      /**
       * How many subscribers this integration has
       *
       * @type {?number}
       */
      this.subscriberCount = data.subscriber_count;
    } else {
      this.subscriberCount ??= null;
    }

    if ('revoked' in data) {
      /**
       * Whether this integration has been revoked
       *
       * @type {?boolean}
       */
      this.revoked = data.revoked;
    } else {
      this.revoked ??= null;
    }

    if ('expire_behavior' in data) {
      /**
       * The behavior of expiring subscribers
       *
       * @type {?IntegrationExpireBehavior}
       */
      this.expireBehavior = data.expire_behavior;
    } else {
      this.expireBehavior ??= null;
    }

    if ('expire_grace_period' in data) {
      /**
       * The grace period (in days) before expiring subscribers
       *
       * @type {?number}
       */
      this.expireGracePeriod = data.expire_grace_period;
    } else {
      this.expireGracePeriod ??= null;
    }

    if ('application' in data) {
      if (this.application) {
        this.application._patch(data.application);
      } else {
        /**
         * The application for this integration
         *
         * @type {?IntegrationApplication}
         */
        this.application = new IntegrationApplication(this.client, data.application);
      }
    } else {
      this.application ??= null;
    }

    const applicationId = data.application_id ?? data.application?.id;
    if (applicationId) {
      /**
       * The id of the application for this integration
       *
       * @type {?Snowflake}
       */
      this.applicationId = applicationId;
    } else {
      this.applicationId ??= null;
    }

    if ('scopes' in data) {
      /**
       * The scopes this application has been authorized for
       *
       * @type {OAuth2Scopes[]}
       */
      this.scopes = data.scopes;
    } else {
      this.scopes ??= [];
    }
  }

  _clone() {
    const clone = super._clone();
    clone.application = this.application?._clone() ?? null;
    return clone;
  }

  /**
   * Whether this integration is partial
   *
   * @type {boolean}
   * @readonly
   */
  get partial() {
    return this.enabled === null;
  }

  /**
   * The date at which this integration was last synced at
   *
   * @type {?Date}
   * @readonly
   */
  get syncedAt() {
    return this.syncedTimestamp && new Date(this.syncedTimestamp);
  }

  /**
   * All roles that are managed by this integration
   *
   * @type {Collection<Snowflake, Role>}
   * @readonly
   */
  get roles() {
    const roles = this.guild.roles.cache;
    return roles.filter(role => role.tags?.integrationId === this.id);
  }

  /**
   * Deletes this integration.
   *
   * @returns {Promise<Integration>}
   * @param {string} [reason] Reason for deleting this integration
   */
  async delete(reason) {
    await this.guild.integrations.delete(this.id, reason);
    return this;
  }

  toJSON() {
    return super.toJSON({
      role: 'roleId',
      guild: 'guildId',
      user: 'userId',
    });
  }
}
