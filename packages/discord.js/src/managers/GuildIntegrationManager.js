import { Collection } from '@discordjs/collection';
import { Routes } from 'discord-api-types/v10';
import { DiscordjsTypeError, ErrorCodes } from '../errors/index.js';
import { Integration } from '../structures/Integration.js';
import { CachedManager } from './CachedManager.js';

/**
 * Manages API methods for guild integrations and stores their cache.
 *
 * @extends {CachedManager}
 */
export class GuildIntegrationManager extends CachedManager {
  constructor(guild, iterable) {
    super(guild.client, Integration, iterable);

    /**
     * The guild this manager belongs to
     *
     * @type {Guild}
     */
    this.guild = guild;
  }

  /**
   * The cache of this manager
   *
   * @type {Collection<Snowflake|string, Integration>}
   * @name GuildIntegrationManager#cache
   */

  _add(data, cache) {
    return super._add(data, cache, { extras: [this.guild] });
  }

  /**
   * Data that resolves to give an Integration object. This can be:
   * - An Integration object
   * - A Snowflake
   *
   * @typedef {Integration|Snowflake} IntegrationResolvable
   */

  /**
   * Resolves an {@link IntegrationResolvable} to an {@link Integration} object.
   *
   * @method resolve
   * @memberof GuildIntegrationManager
   * @instance
   * @param {IntegrationResolvable} integration The integration resolvable to resolve
   * @returns {?Integration}
   */

  /**
   * Resolves an {@link IntegrationResolvable} to an {@link Integration} id.
   *
   * @method resolveId
   * @memberof GuildIntegrationManager
   * @instance
   * @param {IntegrationResolvable} integration The integration resolvable to resolve
   * @returns {?Snowflake}
   */

  /**
   * Options used to fetch the integrations of a guild.
   *
   * @typedef {Object} FetchGuildIntegrationsOptions
   * @property {boolean} [cache=true] Whether to cache the fetched integrations
   */

  /**
   * Fetches the integrations of this guild.
   * <info>Discord returns a maximum of 50 integrations. Any further integrations cannot be fetched.</info>
   *
   * @param {FetchGuildIntegrationsOptions} [options] Options for fetching the integrations
   * @returns {Promise<Collection<Snowflake|string, Integration>>}
   * @example
   * // Fetch integrations
   * guild.integrations.fetch()
   *   .then(integrations => console.log(`Fetched ${integrations.size} integrations`))
   *   .catch(console.error);
   */
  async fetch({ cache } = {}) {
    const data = await this.client.rest.get(Routes.guildIntegrations(this.guild.id));
    return data.reduce(
      (integrations, integration) => integrations.set(integration.id, this._add(integration, cache)),
      new Collection(),
    );
  }

  /**
   * Deletes an integration.
   *
   * @param {IntegrationResolvable} integration The integration to delete
   * @param {string} [reason] The reason for deleting the integration
   * @returns {Promise<void>}
   */
  async delete(integration, reason) {
    const integrationId = this.resolveId(integration);
    if (!integrationId) {
      throw new DiscordjsTypeError(ErrorCodes.InvalidType, 'integration', 'IntegrationResolvable', true);
    }

    await this.client.rest.delete(Routes.guildIntegration(this.guild.id, integrationId), { reason });
  }
}
