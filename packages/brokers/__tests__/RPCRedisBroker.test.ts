import { Buffer } from 'node:buffer';
import { EventEmitter } from 'node:events';
import type { Redis } from 'ioredis';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { DefaultBrokerOptions, RPCRedisBroker } from '../src/index.js';

function createBroker() {
	const reader = Object.assign(new EventEmitter(), { subscribe: vi.fn(), unsubscribe: vi.fn() });
	const client = {
		defineCommand: vi.fn(),
		duplicate: () => reader,
		// Different streams can return the same entry ID.
		xadd: vi.fn().mockResolvedValue('1-0'),
	};
	const decode = vi.fn(DefaultBrokerOptions.decode);
	const broker = new RPCRedisBroker(client as unknown as Redis, { group: 'group', name: 'caller', decode });
	const reply = (channel: string, data: string) =>
		reader.emit('messageBuffer', Buffer.from(channel), DefaultBrokerOptions.encode(data));

	return { broker, decode, reader, reply };
}

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
});

test('RPC replies with the same entry ID on different streams reach their own callers', async () => {
	const { broker, reader, reply } = createBroker();
	const first = broker.call('alpha', []);
	const second = broker.call('beta', []);
	await vi.advanceTimersByTimeAsync(0);

	reply('alpha:1-0', 'first');
	await vi.advanceTimersByTimeAsync(0);
	expect(reader.unsubscribe).toHaveBeenCalledExactlyOnceWith('alpha:1-0');

	reply('beta:1-0', 'second');
	expect(vi.getTimerCount()).toBe(0);
	await expect(Promise.all([first, second])).resolves.toEqual(['first', 'second']);
	expect(reader.unsubscribe).toHaveBeenLastCalledWith('beta:1-0');
});

test('timing out one RPC call leaves the same entry ID on another stream pending', async () => {
	const { broker, decode, reply } = createBroker();
	const first = expect(broker.call('alpha', [], 10)).rejects.toThrow('timed out after 10ms');
	const second = broker.call('beta', []);
	await vi.advanceTimersByTimeAsync(10);
	await first;

	reply('alpha:1-0', 'late');
	reply('beta:1-0', 'second');
	expect(decode).toHaveBeenCalledOnce();
	expect(vi.getTimerCount()).toBe(0);
	await expect(second).resolves.toBe('second');
});

test('RPC event names can contain colons', async () => {
	const { broker, reader, reply } = createBroker();
	const result = broker.call('guild:count', []);
	await vi.advanceTimersByTimeAsync(0);
	expect(reader.subscribe).toHaveBeenCalledExactlyOnceWith('guild:count:1-0');

	reply('guild:count:1-0', 'response');
	expect(vi.getTimerCount()).toBe(0);
	await expect(result).resolves.toBe('response');
});
