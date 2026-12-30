import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ChannelType, Client } from '../src/index.js';

const userIds = ['100000000000000003', '100000000000000004'];

function createChannel(context) {
  const guildId = '100000000000000001';
  const makeRequest = context.mock.fn(async () => Response.json({ code: 'test', guild_id: guildId }));
  const client = new Client({ intents: [], rest: { makeRequest } });
  context.after(() => client.destroy());
  client.rest.setToken('offline');

  const guild = client.guilds._add({ id: guildId });
  const channel = client.channels._add(
    { id: '100000000000000002', guild_id: guildId, type: ChannelType.GuildText },
    guild,
  );
  return { channel, makeRequest };
}

test('createInvite sends target user ids in JSON without a CSV upload', async context => {
  const { channel, makeRequest } = createChannel(context);
  const invite = await channel.createInvite({ targetUserIds: userIds, maxAge: 3_600 });

  assert.equal(invite.code, 'test');
  const { body } = makeRequest.mock.calls[0].arguments[1];
  const data = JSON.parse(body);
  assert.deepEqual(data.target_user_ids, userIds);
  assert.equal(data.max_age, 3_600);
});

test('targetUsersFile still uploads a CSV without target_user_ids', async context => {
  const { channel, makeRequest } = createChannel(context);
  await channel.createInvite({ targetUsersFile: userIds });

  const { body } = makeRequest.mock.calls[0].arguments[1];
  assert.equal(await body.get('target_users_file').text(), userIds.join('\n'));
  assert.equal('target_user_ids' in JSON.parse(body.get('payload_json')), false);
});

test('targetUserIds and targetUsersFile cannot be combined', async context => {
  const { channel, makeRequest } = createChannel(context);
  await assert.rejects(channel.createInvite({ targetUserIds: userIds, targetUsersFile: userIds }), {
    code: 'InviteTargetUsersConflict',
  });
  assert.equal(makeRequest.mock.callCount(), 0);
});

test('targetUserIds rejects non-arrays and non-string entries before sending the invite', async context => {
  const { channel, makeRequest } = createChannel(context);
  await assert.rejects(channel.createInvite({ targetUserIds: userIds[0] }), { code: 'InvalidType' });
  const sparse = [];
  sparse[1] = userIds[0];
  for (const targetUserIds of [[userIds[0], null], sparse]) {
    await assert.rejects(channel.createInvite({ targetUserIds }), { code: 'InvalidElement' });
  }
  assert.equal(makeRequest.mock.callCount(), 0);
});

test('targetUserIds accepts up to 1,000 ids without truncation', async context => {
  const { channel, makeRequest } = createChannel(context);
  const ids = Array.from({ length: 1_000 }, (_, index) => String(100_000_000_000_000_000n + BigInt(index)));
  await channel.guild.invites.create(channel, { targetUserIds: ids });
  assert.deepEqual(JSON.parse(makeRequest.mock.calls[0].arguments[1].body).target_user_ids, ids);

  await assert.rejects(channel.createInvite({ targetUserIds: [...ids, '200000000000000000'] }), {
    code: 'InviteTargetUserIdsLimit',
  });
  assert.equal(makeRequest.mock.callCount(), 1);
});
