import { strictEqual } from 'node:assert/strict';
import { Client, Message, SnowflakeUtil } from '../src/index.js';

const client = new Client({ intents: [] });
const timestamp = '2026-01-01T00:00:00.123000+00:00';

const rawMessage = {
  id: SnowflakeUtil.generate({ timestamp: Date.parse(timestamp) }).toString(),
  type: 0,
  channel_id: '222078108977594368',
  author: { id: '222078108977594369', username: 'djs', discriminator: '0', global_name: null, avatar: null },
  content: 'Hello',
  timestamp,
  edited_timestamp: null,
  tts: false,
  mention_everyone: false,
  mentions: [],
  mention_roles: [],
  attachments: [],
  embeds: [],
  pinned: false,
};
const rawEditedMessage = { ...rawMessage, edited_timestamp: '2026-01-01T00:01:00.456000+00:00' };

const message = new Message(client, rawMessage);
const editedMessage = new Message(client, rawEditedMessage);

strictEqual(message.equals(new Message(client, rawMessage), rawMessage), true);
strictEqual(editedMessage.equals(new Message(client, rawEditedMessage), rawEditedMessage), true);

strictEqual(message.equals(editedMessage, rawEditedMessage), false);
strictEqual(editedMessage.equals(message, rawMessage), false);
