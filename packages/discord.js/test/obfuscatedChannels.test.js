import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ChannelFlags, ChannelType, Client, OverwriteType, PermissionFlagsBits } from '../src/index.js';

function createChannels(context) {
  const client = new Client({ intents: [] });
  context.after(() => client.destroy());
  const guild = client.guilds._add({ id: '100000000000000001' });
  const overwrite = {
    id: guild.id,
    type: OverwriteType.Role,
    allow: '0',
    deny: String(PermissionFlagsBits.ViewChannel),
  };
  const data = {
    guild_id: guild.id,
    name: '___hidden___',
    flags: ChannelFlags.ChannelObfuscated,
    permission_overwrites: [overwrite],
  };
  const parent = client.channels._add({ ...data, id: '100000000000000002', type: ChannelType.GuildCategory }, guild);
  const child = client.channels._add(
    { ...data, id: '100000000000000003', type: ChannelType.GuildText, parent_id: parent.id },
    guild,
  );
  return { child, parent };
}

function update(channel, changes) {
  channel.client.actions.ChannelUpdate.handle({ id: channel.id, type: channel.type, ...changes });
}

test('permissionsLocked is unknown while either channel is obfuscated', context => {
  const { child, parent } = createChannels(context);
  assert.equal(child.permissionsLocked, null);

  update(child, { flags: 0 });
  assert.equal(child.permissionsLocked, null);

  update(child, { flags: ChannelFlags.ChannelObfuscated });
  update(parent, { flags: 0 });
  assert.equal(child.permissionsLocked, null);
});

test('permissionsLocked compares overwrites again when both channels become visible', context => {
  const { child, parent } = createChannels(context);
  update(parent, { flags: 0 });
  update(child, { flags: 0 });
  assert.equal(child.permissionsLocked, true);

  update(child, { permission_overwrites: [] });
  assert.equal(child.permissionsLocked, false);
});

test('permissionsLocked is unknown for a visible channel with an uncached or missing parent', context => {
  const { child } = createChannels(context);
  update(child, { flags: 0, parent_id: '100000000000000004' });
  assert.equal(child.permissionsLocked, null);

  update(child, { parent_id: null });
  assert.equal(child.permissionsLocked, null);
});
