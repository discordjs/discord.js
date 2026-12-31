import { Events } from '../../util/Events.js';
import { Action } from './Action.js';

export class IntegrationDeleteAction extends Action {
  handle(data) {
    const guild = this.client.guilds.cache.get(data.guild_id);

    if (!guild) return {};

    const integration = this.getIntegration(data, guild);

    if (integration) {
      guild.integrations.cache.delete(integration.id);

      /**
       * Emitted whenever a guild integration is deleted.
       *
       * @event Client#integrationDelete
       * @param {Integration} integration The deleted integration
       */
      this.client.emit(Events.IntegrationDelete, integration);
    }

    return { integration };
  }
}
