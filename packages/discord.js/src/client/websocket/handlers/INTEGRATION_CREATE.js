import { Integration } from '../../../structures/Integration.js';
import { Events } from '../../../util/Events.js';

export default (client, { d: data }) => {
  const guild = client.guilds.cache.get(data.guild_id);
  if (!guild) return;

  /**
   * Emitted whenever a guild integration is created.
   *
   * @event Client#integrationCreate
   * @param {Integration} integration The integration that was created
   */
  client.emit(Events.IntegrationCreate, new Integration(client, data, guild));
};
