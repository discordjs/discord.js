import { deepStrictEqual, fail, strictEqual } from 'node:assert/strict';
import { after, test } from 'node:test';
import { Client, MessageCollector } from '../src/index.js';

const client = new Client({ intents: [] });
const channel = { client, id: '1' };
const first = { id: '2', channelId: channel.id };
const second = { id: '3', channelId: channel.id };

after(() => client.destroy());

for (const accepted of [true, false]) {
  test(`a pending filter cannot emit ${accepted ? 'collect' : 'ignore'} after reaching max`, async () => {
    const started = Promise.withResolvers();
    const pending = Promise.withResolvers();
    const collector = new MessageCollector(channel, {
      max: 1,
      filter(message) {
        if (message === second) return true;
        started.resolve();
        return pending.promise;
      },
    });
    const events = [];
    collector.on('collect', message => events.push(`collect:${message.id}`));
    collector.on('ignore', message => events.push(`ignore:${message.id}`));
    collector.on('end', (_, reason) => events.push(`end:${reason}`));

    const slow = collector.handleCollect(first);
    await started.promise;
    await collector.handleCollect(second);
    strictEqual(collector.ended, true);
    pending.resolve(accepted);
    await slow;

    deepStrictEqual(events, [`collect:${second.id}`, 'end:limit']);
    deepStrictEqual([...collector.collected.values()], [second]);
  });
}

test('stopping during collect skips the filter', async () => {
  const pending = Promise.withResolvers();
  const collector = new MessageCollector(channel, { filter: () => fail('unexpected filter after end') });
  collector.collect = () => pending.promise;

  const collecting = collector.handleCollect(first);
  collector.stop();
  pending.resolve(first.id);
  await collecting;
});

test('a pending disposal cannot remove a message after stop', async () => {
  const pending = Promise.withResolvers();
  const collector = new MessageCollector(channel, { dispose: true });
  await collector.handleCollect(first);
  collector.filter = () => pending.promise;
  collector.on('dispose', () => fail('unexpected dispose after end'));

  const disposing = collector.handleDispose(first);
  collector.stop();
  pending.resolve(true);
  await disposing;

  strictEqual(collector.collected.get(first.id), first);
});
