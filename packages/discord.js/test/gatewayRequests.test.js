import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { WebSocketShardEvents } from '@discordjs/ws';
import { Client, Events, Guild } from '../src/index.js';

const guildIds = ['100000000000000001', '100000000004194305'];

function createGuild(t, send) {
  const client = new Client({ intents: [], ws: { shardCount: 2 } });
  t.after(() => client.destroy());
  t.mock.method(client.ws, 'send', send);
  return new Guild(client, { id: guildIds[0], shardId: 0 });
}

function listenerCounts(client) {
  return {
    members: client.listenerCount(Events.GuildMembersChunk),
    channelInfo: client.listenerCount(Events.ChannelInfo),
    sounds: client.listenerCount(Events.SoundboardSounds),
    dispatch: client.ws.listenerCount(WebSocketShardEvents.Dispatch),
    max: client.getMaxListeners(),
  };
}

for (const [name, request] of [
  ['fetch members', guild => guild.members.fetch({ query: 'a', time: 100 })],
  ['request channel info', guild => guild.requestChannelInfo({ fields: [], time: 100 })],
  ['fetch soundboard sounds', guild => guild.client.guilds.fetchSoundboardSounds({ guildIds: [guild.id], time: 100 })],
]) {
  for (const failure of ['throw', 'reject']) {
    test(`${name} cleans up when send fails (${failure})`, async t => {
      const error = new Error('Send failed');
      const guild = createGuild(t, () => {
        if (failure === 'throw') throw error;
        return Promise.reject(error);
      });
      const before = listenerCounts(guild.client);

      await assert.rejects(request(guild), reason => reason === error);
      assert.deepEqual(listenerCounts(guild.client), before);
    });
  }
}

test('a late send failure after the final chunk does not clean up twice', async t => {
  const send = Promise.withResolvers();
  const guild = createGuild(t, () => send.promise);
  const before = listenerCounts(guild.client);
  const members = guild.members.fetch({ query: 'a', nonce: 'test' });
  guild.client.emit(Events.GuildMembersChunk, new Map(), guild, { nonce: 'test', count: 1 });

  assert.equal((await members).size, 0);
  send.reject(new Error('Late failure'));
  await setImmediate();
  assert.deepEqual(listenerCounts(guild.client), before);
});

test('soundboard requests handle replies during send on multiple shards', { timeout: 2_000 }, async t => {
  const { client } = createGuild(t, (_, { d }) => {
    client.emit(Events.SoundboardSounds, new Map(), { id: d.guild_ids[0] });
  });
  const before = listenerCounts(client);

  const sounds = await client.guilds.fetchSoundboardSounds({ guildIds, time: 100 });
  assert.equal(client.ws.send.mock.callCount(), 2);
  assert.deepEqual([...sounds.keys()], guildIds);
  assert.deepEqual(listenerCounts(client), before);
});

test('a second soundboard send throwing does not leave the first rejection unhandled', async t => {
  const first = Promise.withResolvers();
  const error = new Error('Second send failed');
  const { client } = createGuild(t, (_, { d }) => {
    if (d.guild_ids[0] === guildIds[0]) return first.promise;
    throw error;
  });
  const before = listenerCounts(client);
  await assert.rejects(client.guilds.fetchSoundboardSounds({ guildIds }), reason => reason === error);
  assert.equal(client.ws.send.mock.callCount(), 2);

  first.reject(new Error('First send failed later'));
  await setImmediate();
  assert.deepEqual(listenerCounts(client), before);
});

test('a synchronous send failure stops the remaining soundboard requests', async t => {
  const { client } = createGuild(t, () => {
    throw new Error('Shard unavailable');
  });

  await assert.rejects(client.guilds.fetchSoundboardSounds({ guildIds }), /Shard unavailable/);
  assert.equal(client.ws.send.mock.callCount(), 1);
});
