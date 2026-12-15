import { WebSocketShardEvents } from '@discordjs/ws';
import { GatewayIntentBits } from 'discord-api-types/v10';
import { expect, test } from 'vitest';
import { Client } from '../src/index.js';

test('isReady goes false when every shard disconnects and true again on resume', () => {
  const client = new Client({ intents: [GatewayIntentBits.Guilds] });
  client._attachEvents();

  expect(client.isReady()).toBe(false);

  client.ws.emit(WebSocketShardEvents.Ready, {}, 0);
  client._triggerClientReady();
  expect(client.isReady()).toBe(true);

  client.ws.emit(WebSocketShardEvents.Closed, 1006, 0);
  expect(client.isReady()).toBe(false);

  client.ws.emit(WebSocketShardEvents.Resumed, 0);
  expect(client.isReady()).toBe(true);
});
