import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { ChannelType, Client, Collection, Events, GatewayIntentBits, WebSocketShardStatus } from '../src/index.js';

const guildId = '100000000000000001';
const channelId = '100000000000000002';
const user = { id: '100000000000000003', username: 'bot', discriminator: '0', avatar: null, bot: true };
const message = { id: '100000000000000004', guild_id: guildId, channel_id: channelId };
const pinTime = '2026-01-01T00:00:00Z';
const pendingGuild = '100000000000000005';
const lastGuild = '100000000000000006';

async function startClient(context, options = {}) {
  const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages], ...options });
  context.after(() => client.destroy());
  context.mock.method(client.ws, 'fetchStatus', async () => new Collection([[0, WebSocketShardStatus.Ready]]));
  // eslint-disable-next-line id-length
  const dispatch = (type, data) => client._handlePacket({ t: type, d: data }, 0);
  await dispatch('READY', {
    user,
    application: { id: user.id, flags: 0 },
    guilds: [guildId, pendingGuild, lastGuild].map(id => ({ id, unavailable: true })),
  });
  await dispatch('GUILD_CREATE', {
    id: guildId,
    name: 'available',
    channels: [{ id: channelId, type: ChannelType.GuildText, name: 'chat' }],
  });

  return { client, dispatch, channel: client.channels.cache.get(channelId) };
}

test('a queued message is delivered when the guild wait expires without another packet', async context => {
  const { client, dispatch, channel } = await startClient(context, { waitGuildTimeout: 0 });
  const events = [];
  client.on(Events.ClientReady, () => events.push('ready'));
  client.on(Events.MessageCreate, () => events.push('message'));

  await dispatch('MESSAGE_CREATE', { ...message, author: user, content: 'hello' });
  assert.deepEqual(events, []);
  client.readyTimeout.ref();
  await once(client, Events.ClientReady);
  await setImmediate();

  assert.deepEqual(events, ['ready', 'message']);
  assert.equal(channel.messages.cache.has(message.id), true);
});

test('a delete immediately after readiness cannot overtake a queued message', async context => {
  const { client, dispatch, channel } = await startClient(context);
  const events = [];
  client.on(Events.ClientReady, () => events.push('ready'));
  client.on(Events.MessageCreate, () => events.push('create'));
  client.on(Events.MessageDelete, () => events.push('delete'));

  await dispatch('GUILD_CREATE', { id: pendingGuild, name: 'second' });
  await dispatch('MESSAGE_CREATE', { ...message, author: user, content: 'hello' });
  await dispatch('GUILD_CREATE', { id: lastGuild, name: 'last' });
  await dispatch('MESSAGE_DELETE', message);
  await setImmediate();

  assert.deepEqual(events, ['ready', 'create', 'delete']);
  assert.equal(channel.messages.cache.has(message.id), false);
});

test('receiving a guild while still waiting for others preserves packet order', async context => {
  const { client, dispatch, channel } = await startClient(context);
  const pins = [];
  client.on(Events.ChannelPinsUpdate, updated => pins.push(updated.lastPinTimestamp));

  await dispatch('CHANNEL_PINS_UPDATE', { channel_id: channelId, last_pin_timestamp: pinTime });
  await dispatch('CHANNEL_PINS_UPDATE', { channel_id: channelId, last_pin_timestamp: null });
  await dispatch('GUILD_CREATE', { id: pendingGuild, name: 'second' });
  await setImmediate();
  assert.deepEqual(pins, []);

  await dispatch('GUILD_CREATE', { id: lastGuild, name: 'last' });
  await setImmediate();

  assert.deepEqual(pins, [Date.parse(pinTime), null]);
  assert.equal(channel.lastPinTimestamp, null);
});

test('packets arriving between batches stay behind the startup backlog', async context => {
  const { client, dispatch } = await startClient(context);
  const ids = [];
  client.on(Events.ApplicationCommandPermissionsUpdate, data => ids.push(data.id));
  const update = id =>
    dispatch('APPLICATION_COMMAND_PERMISSIONS_UPDATE', {
      id,
      guild_id: guildId,
      application_id: user.id,
      permissions: [],
    });

  const backlog = Array.from({ length: 150 }, (_, index) => String(index));
  for (const id of backlog) await update(id);
  await dispatch('GUILD_CREATE', { id: pendingGuild, name: 'second' });
  await dispatch('GUILD_CREATE', { id: lastGuild, name: 'last' });
  await setImmediate();
  assert.ok(ids.length > 0 && ids.length < backlog.length);

  await update('150');
  await setImmediate();
  assert.deepEqual(ids, [...backlog, '150']);
});

test('a failed packet handler does not strand the remaining startup packets', async context => {
  const { client, dispatch, channel } = await startClient(context);
  const error = new Error('failed to create message');
  const onError = context.mock.fn();
  client.on(Events.Error, onError);
  context.mock.method(client.actions.MessageCreate, 'handle', () => {
    throw error;
  });

  await dispatch('MESSAGE_CREATE', { ...message, author: user, content: 'hello' });
  await dispatch('CHANNEL_PINS_UPDATE', { channel_id: channelId, last_pin_timestamp: pinTime });
  await dispatch('GUILD_CREATE', { id: pendingGuild, name: 'second' });
  await dispatch('GUILD_CREATE', { id: lastGuild, name: 'last' });
  await setImmediate();

  assert.equal(onError.mock.calls[0].arguments[0], error);
  assert.equal(channel.lastPinTimestamp, Date.parse(pinTime));
});
