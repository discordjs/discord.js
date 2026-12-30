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
  const patch = context.mock.method(client.rest, 'patch', async (_, { body }) => ({
    ...JSON.parse(JSON.stringify(body)),
    id: child.id,
    type: child.type,
    guild_id: guild.id,
    flags: 0,
  }));
  const post = context.mock.method(client.rest, 'post', async (_, { body }) => ({
    ...JSON.parse(JSON.stringify(body)),
    id: '100000000000000004',
    guild_id: guild.id,
    flags: 0,
  }));

  return { child, parent, patch, post, overwrite };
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
  update(child, { flags: 0 });
  assert.equal(child.permissionsLocked, true);
  update(child, { permission_overwrites: [] });
  assert.equal(child.permissionsLocked, false);
});

test('clone rejects an obfuscated source even if the caller overrides the name', async context => {
  const { child, post } = createChannels(context);
  await assert.rejects(child.clone({ name: 'copy' }), { code: 'GuildChannelObfuscated' });
  assert.equal(post.mock.callCount(), 0);
});

test('locking to an obfuscated category fails before any channel edits', async context => {
  const { child, parent, patch } = createChannels(context);
  const error = { code: 'GuildChannelObfuscated' };
  await assert.rejects(child.lockPermissions(), error);
  await assert.rejects(child.edit({ lockPermissions: true }), error);

  update(child, { parent_id: null, flags: 0 });
  const move = context.mock.method(child.guild.channels, 'setPosition', async () => child);
  await assert.rejects(child.setParent(parent, { lockPermissions: true }), error);
  await assert.rejects(child.edit({ parent: parent.id, lockPermissions: true, position: 1 }), error);
  assert.equal(move.mock.callCount(), 0);
  assert.equal(patch.mock.callCount(), 0);
});

test('syncing after a position change reads the latest category overwrites', async context => {
  const { child, parent, patch } = createChannels(context);
  update(parent, { flags: 0 });
  update(child, { flags: 0 });
  context.mock.method(child.guild.channels, 'setPosition', async () => {
    update(parent, { permission_overwrites: [] });
    return child;
  });

  await child.edit({ position: 1, lockPermissions: true });
  assert.deepEqual(patch.mock.calls[0].arguments[1].body.permission_overwrites, []);
});

test('syncing stops if the destination becomes obfuscated during a move', async context => {
  const { child, parent, patch } = createChannels(context);
  update(parent, { flags: 0 });
  update(child, { flags: 0, parent_id: null });
  context.mock.method(child.guild.channels, 'setPosition', async () => {
    update(parent, { flags: ChannelFlags.ChannelObfuscated });
    return child;
  });

  await assert.rejects(child.edit({ parent, position: 1, lockPermissions: true }), { code: 'GuildChannelObfuscated' });
  assert.equal(patch.mock.callCount(), 0);
});

test('moving without syncing and setting explicit overwrites do not read the hidden parent', async context => {
  const { child, parent, patch } = createChannels(context);
  update(child, { parent_id: null, flags: 0 });
  await assert.rejects(child.lockPermissions(), { code: 'GuildChannelOrphan' });
  await child.setParent(parent);
  assert.equal(patch.mock.calls[0].arguments[1].body.permission_overwrites, undefined);

  await child.edit({ permissionOverwrites: [] });
  assert.deepEqual(patch.mock.calls[1].arguments[1].body.permission_overwrites, []);
});

test('visible channels can copy real overwrites even when their name matches the placeholder', async context => {
  const { child, parent, patch, post, overwrite } = createChannels(context);
  update(parent, { flags: 0 });
  update(child, { flags: 0, permission_overwrites: [] });

  await child.lockPermissions();
  await child.clone();
  for (const request of [patch, post]) {
    const { permission_overwrites } = request.mock.calls[0].arguments[1].body;
    assert.deepEqual(JSON.parse(JSON.stringify(permission_overwrites)), [overwrite]);
  }
});
