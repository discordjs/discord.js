import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { DiscordjsErrorCodes, Shard } from '../src/index.js';

async function spawnShard(t, manager = {}) {
  t.mock.method(childProcess, 'fork', () => {
    const child = new EventEmitter();
    child.send = t.mock.fn((message, callback) => callback(null));
    child.kill = t.mock.fn();
    return child;
  });

  const shard = new Shard({ mode: 'process', file: import.meta.filename, respawn: false, ...manager }, 0);
  await shard.spawn(-1);
  return shard;
}

test('exiting rejects all pending requests, including callers sharing a request', { timeout: 2_000 }, async t => {
  const shard = await spawnShard(t);
  const child = shard.process;
  const pending = [
    shard.eval('this.uptime'),
    shard.eval('this.uptime'),
    shard.fetchClientValue('uptime'),
    shard.fetchClientValue('uptime'),
    shard.fetchClientValue('readyAt'),
  ];

  assert.equal(child.send.mock.callCount(), 3);
  child.emit('exit', 1);

  const error = { code: DiscordjsErrorCodes.ShardingNoChildExists };
  await Promise.all(pending.map(request => assert.rejects(request, error)));
  assert.equal(child.listenerCount('message'), 0);
  await assert.rejects(shard._request('_eval', 'this.uptime'), error);
  await assert.rejects(shard.eval('this.uptime'), error);
});

test('replies settle the matching request and still emit a message', { timeout: 2_000 }, async t => {
  const shard = await spawnShard(t);
  const messages = [];
  shard.on('message', message => messages.push(message));

  const evaluation = shard.eval('uptime');
  const fetch = shard.fetchClientValue('uptime');
  const result = { _fetchProp: 'uptime', _result: 42 };
  const error = { _eval: 'uptime', _error: { name: 'ReferenceError', message: 'uptime is not defined' } };
  shard.process.emit('message', result);
  shard.process.emit('message', error);

  await assert.rejects(evaluation, error._error);
  assert.equal(await fetch, 42);
  assert.deepEqual(messages, [result, error]);
});

test('a late send failure cannot cancel a request on the replacement process', { timeout: 2_000 }, async t => {
  const shard = await spawnShard(t, { respawn: true });
  const child = shard.process;
  child.send.mock.mockImplementation(() => {});
  const pending = shard.fetchClientValue('uptime');
  const [, callback] = child.send.mock.calls[0].arguments;
  child.emit('exit', 1);

  const replacement = shard.process;
  const next = shard.fetchClientValue('uptime');
  callback(new Error('Late send failure'));
  await assert.rejects(pending, { code: DiscordjsErrorCodes.ShardingNoChildExists });
  await setImmediate();

  const duplicate = shard.fetchClientValue('uptime');
  assert.equal(replacement.send.mock.callCount(), 1);
  replacement.emit('message', { _fetchProp: 'uptime', _result: 42 });
  assert.deepEqual(await Promise.all([next, duplicate]), [42, 42]);
});

test('only the requesting process receives results and errors', async t => {
  const shard = await spawnShard(t, {
    async fetchClientValues() {
      return [42];
    },
    async _performOnShards() {
      throw new Error('Evaluation failed');
    },
  });
  const child = shard.process;
  const fetch = { _sFetchProp: 'uptime', _sFetchPropShard: 1 };
  const evaluate = { _sEval: 'this.uptime', _sEvalShard: 1 };
  child.emit('message', fetch);
  child.emit('message', evaluate);
  shard.kill();
  const replacement = await shard.spawn(-1);
  child.emit('message', fetch);
  await setImmediate();
  assert.equal(replacement.send.mock.callCount(), 0);

  replacement.emit('message', fetch);
  replacement.emit('message', evaluate);
  await setImmediate();
  const [result, error] = replacement.send.mock.calls.map(call => call.arguments[0]);
  assert.deepEqual(result, { ...fetch, _result: [42] });
  assert.partialDeepStrictEqual(error, { ...evaluate, _error: { message: 'Evaluation failed' } });
});
