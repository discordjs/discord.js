'use strict';

const ClientApplication = require('../../../structures/ClientApplication');
let ClientUser;

module.exports = (client, { d: data }, shard) => {
  if (client.user) {
    client.user._patch(data.user);
  } else {
    ClientUser ??= require('../../../structures/ClientUser');
    client.user = new ClientUser(client, data.user);
    client.users.cache.set(client.user.id, client.user);
  }

  const expectedGuilds = new Set();
  for (const guild of data.guilds) {
    expectedGuilds.add(guild.id);
    guild.shardId = shard.id;
    client.guilds._add(guild);
  }

  // Guilds the client left while this shard was disconnected are absent from the payload
  for (const guild of client.guilds.cache.values()) {
    if (guild.shardId === shard.id && !expectedGuilds.has(guild.id)) {
      client.actions.GuildDelete.handle({ id: guild.id });
    }
  }

  if (client.application) {
    client.application._patch(data.application);
  } else {
    client.application = new ClientApplication(client, data.application);
  }

  shard.checkReady();
};
