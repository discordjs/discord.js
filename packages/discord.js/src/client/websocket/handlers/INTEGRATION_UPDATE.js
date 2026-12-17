import { Integration } from '../../../structures/Integration.js';
import { Events } from '../../../util/Events.js';

export default (client, { d: data }) => {
  const guild = client.guilds.cache.get(data.guild_id);
  if (!guild) return;

  /**
   * Emitted whenever a guild integration is updated.
   *
   * @event Client#integrationUpdate
   * @param {Integration} integration The integration after the update
   */
  client.emit(Events.IntegrationUpdate, new Integration(client, data, guild));
};
