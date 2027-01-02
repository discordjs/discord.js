import { Events } from '../../../util/Events.js';

export default (client, { d: data }) => {
  const guild = client.guilds.cache.get(data.guild_id);
  if (!guild) return;

  const oldIntegration = guild.integrations.cache.get(data.id)?._clone() ?? null;
  const newIntegration = guild.integrations._add(data);

  /**
   * Emitted whenever a guild integration is updated.
   *
   * @event Client#integrationUpdate
   * @param {?Integration} oldIntegration The integration before the update
   * @param {Integration} newIntegration The integration after the update
   */
  client.emit(Events.IntegrationUpdate, oldIntegration, newIntegration);
};
