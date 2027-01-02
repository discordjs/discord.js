import { Buffer } from 'node:buffer';
import { Collection } from '@discordjs/collection';
import { Routes, PermissionFlagsBits, InviteType } from 'discord-api-types/v10';
import { DiscordjsError, DiscordjsTypeError, ErrorCodes } from '../errors/index.js';
import { resolveInviteTargetUsersFile } from '../util/DataResolver.js';
import { InviteFlagsBitField } from '../util/InviteFlagsBitField.js';
import { _transformAPIInviteTargetUsersJobStatus } from '../util/Transformers.js';
import { BaseInvite } from './BaseInvite.js';
import { GuildScheduledEvent } from './GuildScheduledEvent.js';
import { IntegrationApplication } from './IntegrationApplication.js';
import { InviteGuild } from './InviteGuild.js';
import { InviteRole } from './InviteRole.js';

/**
 * A channel invite leading to a guild.
 *
 * @extends {BaseInvite}
 */
export class GuildInvite extends BaseInvite {
  constructor(client, data) {
    super(client, data);

    // Type may be missing from audit logs.
    this.type = InviteType.Guild;

    /**
     * The id of the guild this invite is for.
     *
     * @type {Snowflake}
     */
    // Guild id may be missing from audit logs.
    this.guildId = data.guild_id ?? data.guild.id;

    /**
     * The maximum age of the invite in seconds. `0` for no expiry.
     * <info>This is only available when the invite was fetched through {@link GuildInviteManager#fetch}
     * or created through {@link GuildInviteManager#create}.</info>
     *
     * @name GuildInvite#maxAge
     * @type {?number}
     */

    /**
     * The approximate total number of members of the guild.
     * <info>This is only available when the invite was fetched through {@link Client#fetchInvite}.</info>
     *
     * @name GuildInvite#approximateMemberCount
     * @type {?number}
     */
  }

  _patch(data) {
    super._patch(data);

    if ('flags' in data) {
      /**
       * The flags of this invite.
       *
       * @type {Readonly<InviteFlagsBitField>}
       */
      this.flags = new InviteFlagsBitField(data.flags).freeze();
    } else {
      this.flags ??= new InviteFlagsBitField().freeze();
    }

    if ('guild' in data) {
      /**
       * The guild the invite is for. May include welcome screen data.
       *
       * @type {?(Guild|InviteGuild)}
       */
      this.guild = this.client.guilds.cache.get(data.guild.id) ?? new InviteGuild(this.client, data.guild);
    } else {
      this.guild ??= null;
    }

    if ('channel' in data) {
      /**
       * The channel this invite is for.
       *
       * @type {?GuildInvitableChannel}
       */
      this.channel =
        this.client.channels._add(data.channel, this.guild, { cache: false }) ??
        this.client.channels.cache.get(this.channelId);

      this.channelId ??= data.channel.id;
    }

    if ('target_type' in data) {
      /**
       * The target type.
       *
       * @type {?InviteTargetType}
       */
      this.targetType = data.target_type;
    } else {
      this.targetType ??= null;
    }

    if ('target_user' in data) {
      /**
       * The user whose stream to display for this voice channel stream invite.
       *
       * @type {?User}
       */
      this.targetUser = this.client.users._add(data.target_user);
    } else {
      this.targetUser ??= null;
    }

    if ('target_application' in data) {
      /**
       * The embedded application to open for this voice channel embedded application invite.
       *
       * @type {?IntegrationApplication}
       */
      this.targetApplication = new IntegrationApplication(this.client, data.target_application);
    } else {
      this.targetApplication ??= null;
    }

    if ('guild_scheduled_event' in data) {
      /**
       * The guild scheduled event data if there is a {@link GuildScheduledEvent} in the channel.
       *
       * @type {?GuildScheduledEvent}
       */
      this.guildScheduledEvent = new GuildScheduledEvent(this.client, data.guild_scheduled_event);
    } else {
      this.guildScheduledEvent ??= null;
    }

    if ('uses' in data) {
      /**
       * How many times this invite has been used.
       * <info>This is only available when the invite was fetched through {@link GuildInviteManager#fetch}
       * or created through {@link GuildInviteManager#create}.</info>
       *
       * @type {?number}
       */
      this.uses = data.uses;
    } else {
      this.uses ??= null;
    }

    if ('max_uses' in data) {
      /**
       * The maximum uses of this invite.
       * <info>This is only available when the invite was fetched through {@link GuildInviteManager#fetch}
       * or created through {@link GuildInviteManager#create}.</info>
       *
       * @type {?number}
       */
      this.maxUses = data.max_uses;
    } else {
      this.maxUses ??= null;
    }

    if ('temporary' in data) {
      /**
       * Whether this invite grants temporary membership.
       * <info>This is only available when the invite was fetched through {@link GuildInviteManager#fetch}
       * or created through {@link GuildInviteManager#create}.</info>
       *
       * @type {?boolean}
       */
      this.temporary = data.temporary ?? null;
    } else {
      this.temporary ??= null;
    }

    if ('approximate_presence_count' in data) {
      /**
       * The approximate number of online members of the guild.
       * <info>This is only available when the invite was fetched through {@link Client#fetchInvite}.</info>
       *
       * @type {?number}
       */
      this.approximatePresenceCount = data.approximate_presence_count;
    } else {
      this.approximatePresenceCount ??= null;
    }

    if ('roles' in data || 'role_ids' in data) {
      /**
       * The roles assigned to the user upon accepting the invite.
       *
       * @type {?Collection<Snowflake, Role|InviteRole>}
       */
      this.roles = new Collection(
        data.roles?.map(role => [role.id, this.guild?.roles?._add(role, false) ?? new InviteRole(this.client, role)]) ??
          // `role_ids` is only received from gateway `INVITE_CREATE` event, so `this.guild` should be "Guild" instance
          data.role_ids?.map(roleId => [roleId, this.guild.roles.resolve(roleId)]),
      );
    } else {
      this.roles ??= null;
    }
  }

  /**
   * Whether the invite is deletable by the client user.
   *
   * @type {boolean}
   * @readonly
   */
  get deletable() {
    const guild = this.guild;
    if (!guild || !this.client.guilds.cache.has(guild.id)) return false;
    if (!guild.members.me) throw new DiscordjsError(ErrorCodes.GuildUncachedMe);
    return Boolean(
      this.channel?.permissionsFor(this.client.user).has(PermissionFlagsBits.ManageChannels, false) ||
      guild.members.me.permissions.has(PermissionFlagsBits.ManageGuild),
    );
  }

  /**
   * Delete this invite.
   *
   * @param {string} [reason] Reason for deleting this invite
   * @returns {Promise<void>}
   */
  async delete(reason) {
    await this.client.rest.delete(Routes.invite(this.code), { reason });
  }

  /**
   * Update target users of this invite.
   *
   * @param {UserResolvable[]|BufferResolvable} targetUsersFile An array of users or a CSV file with a single column of user ids
   * for all the users able to accept this invite
   * @returns {Promise<void>}
   */
  async updateTargetUsers(targetUsersFile) {
    await this.client.rest.put(Routes.inviteTargetUsers(this.code), {
      files: [
        {
          key: 'target_users_file',
          data: await resolveInviteTargetUsersFile(this.client, targetUsersFile),
          name: 'users.csv',
          contentType: 'text/csv',
        },
      ],
    });
  }

  /**
   * Adds a single target user to this invite.
   *
   * @param {UserResolvable} user The user to add
   * @returns {Promise<void>}
   */
  async addTargetUser(user) {
    const userId = this.client.users.resolveId(user);
    if (!userId) throw new DiscordjsTypeError(ErrorCodes.InvalidType, 'user', 'UserResolvable');

    await this.client.rest.put(Routes.inviteTargetUser(this.code, userId));
  }

  /**
   * Removes a single target user from this invite.
   *
   * @param {UserResolvable} user The user to remove
   * @returns {Promise<void>}
   */
  async removeTargetUser(user) {
    const userId = this.client.users.resolveId(user);
    if (!userId) throw new DiscordjsTypeError(ErrorCodes.InvalidType, 'user', 'UserResolvable');

    await this.client.rest.delete(Routes.inviteTargetUser(this.code, userId));
  }

  /**
   * Adds multiple target users to this invite.
   *
   * @param {UserResolvable[]} users The users to add (max 1000)
   * @returns {Promise<void>}
   */
  async bulkAddTargetUsers(users) {
    const userIds = users.map(user => {
      const userId = this.client.users.resolveId(user);
      if (!userId) throw new DiscordjsTypeError(ErrorCodes.InvalidElement, 'Array', 'users', user);
      return userId;
    });

    await this.client.rest.post(Routes.inviteTargetUsersBulkAdd(this.code), {
      body: { user_ids: userIds },
    });
  }

  /**
   * Removes multiple target users from this invite.
   *
   * @param {UserResolvable[]} users The users to remove (max 1000)
   * @returns {Promise<void>}
   */
  async bulkDeleteTargetUsers(users) {
    const userIds = users.map(user => {
      const userId = this.client.users.resolveId(user);
      if (!userId) throw new DiscordjsTypeError(ErrorCodes.InvalidElement, 'Array', 'users', user);
      return userId;
    });

    await this.client.rest.post(Routes.inviteTargetUsersBulkDelete(this.code), {
      body: { user_ids: userIds },
    });
  }

  /**
   * Get target users of this invite.
   *
   * @returns {Promise<Buffer>}
   */
  async fetchTargetUsers() {
    const arrayBuff = await this.client.rest.get(Routes.inviteTargetUsers(this.code));

    return Buffer.from(arrayBuff);
  }

  /**
   * Get status of the job processing target users of this invite.
   *
   * @returns {Promise<TargetUsersJobStatusForInvite>}
   */
  async fetchTargetUsersJobStatus() {
    const job = await this.client.rest.get(Routes.inviteTargetUsersJobStatus(this.code));
    return _transformAPIInviteTargetUsersJobStatus(job);
  }

  toJSON() {
    return super.toJSON({
      presenceCount: false,
      memberCount: false,
      guild: 'guildId',
    });
  }
}
