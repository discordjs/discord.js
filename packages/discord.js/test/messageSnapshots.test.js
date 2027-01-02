import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ChannelType, MessageReferenceType, MessageType } from 'discord-api-types/v10';
import { Client } from '../src/index.js';

const guildId = '100000000000000000';
const channelId = '200000000000000000';
const originalId = '300000000000000000';
const timestamp = '2026-01-01T00:00:00.000Z';

function createChannel() {
  const client = new Client({ intents: [] });
  const guild = client.guilds._add({
    id: guildId,
    channels: [{ id: channelId, guild_id: guildId, type: ChannelType.GuildText, name: 'test' }],
  });
  return guild.channels.cache.get(channelId);
}

function createForward() {
  return {
    id: '400000000000000000',
    channel_id: channelId,
    guild_id: guildId,
    type: MessageType.Default,
    content: '',
    author: { id: '500000000000000000', username: 'forwarder' },
    timestamp,
    message_reference: {
      type: MessageReferenceType.Forward,
      message_id: originalId,
      channel_id: channelId,
      guild_id: guildId,
    },
    message_snapshots: [
      { message: { type: MessageType.Default, content: 'before edit', embeds: [], attachments: [], timestamp } },
    ],
  };
}

test('a snapshot does not overwrite the cached original message', () => {
  const channel = createChannel();
  const original = channel.messages._add({
    id: originalId,
    channel_id: channelId,
    guild_id: guildId,
    type: MessageType.Default,
    content: 'after edit',
    author: { id: '600000000000000000', username: 'author' },
    embeds: [{ title: 'embed' }],
    timestamp,
    edited_timestamp: '2026-01-01T00:01:00.000Z',
  });

  const forward = channel.messages._add(createForward());
  const snapshot = forward.messageSnapshots.get(originalId);

  assert.equal(channel.messages.cache.get(originalId), original);
  assert.equal(original.content, 'after edit');
  assert.equal(original.embeds.length, 1);
  assert.notEqual(snapshot, original);
  assert.equal(snapshot.content, 'before edit');
  assert.equal(snapshot.editedTimestamp, null);
});

test('a snapshot is not cached when the original message is unknown', () => {
  const channel = createChannel();
  const forward = channel.messages._add(createForward());

  assert.equal(channel.messages.cache.has(originalId), false);
  assert.equal(forward.messageSnapshots.get(originalId).content, 'before edit');
});
