import { Events } from '../../../util/Events.js';

export default (client, { d: data }) => {
  const guild = client.guilds.cache.get(data.guild_id);
  if (!guild) return;

  /**
   * Represents the properties of a deleted integration
   *
   * @typedef {Object} IntegrationDeleteData
   * @property {Snowflake} id The id of the integration
   * @property {Guild} guild The guild the integration was deleted from
   * @property {?Snowflake} applicationId The id of the bot/OAuth2 application for the integration
   */

  /**
   * Emitted whenever a guild integration is deleted.
   *
   * @event Client#integrationDelete
   * @param {IntegrationDeleteData} data The deleted integration
   */
  client.emit(Events.IntegrationDelete, {
    id: data.id,
    guild,
    applicationId: data.application_id ?? null,
  });
};
