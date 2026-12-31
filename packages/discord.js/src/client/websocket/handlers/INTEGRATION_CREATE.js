import { Events } from '../../../util/Events.js';

export default (client, { d: data }) => {
  const guild = client.guilds.cache.get(data.guild_id);
  if (!guild) return;

  const integration = guild.integrations._add(data);

  /**
   * Emitted whenever a guild integration is created.
   *
   * @event Client#integrationCreate
   * @param {Integration} integration The integration that was created
   */
  client.emit(Events.IntegrationCreate, integration);
};
