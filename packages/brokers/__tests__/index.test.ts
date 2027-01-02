import { Buffer } from 'node:buffer';
import type Redis from 'ioredis';
import { describe, test, expect, vi } from 'vitest';
import { DefaultBrokerOptions, PubSubRedisBroker } from '../src/index.js';

vi.mock('node:fs', () => ({
	readFileSync: vi.fn(),
}));

const mockRedisClient = {
	defineCommand: vi.fn(),
	xadd: vi.fn(),
	duplicate: vi.fn(() => mockRedisClient),
} as unknown as Redis;

const createMockClient = () => {
	const client = {
		defineCommand: vi.fn(),
		disconnect: vi.fn(),
		duplicate: vi.fn(() => client),
		pipeline: vi.fn(() => ({ exec: vi.fn() })),
		xack: vi.fn(),
		xclaimBuffer: vi.fn(),
		xgroup: vi.fn(),
		xpending: vi.fn().mockResolvedValue([]),
		// Never resolves by default, which keeps the broker waiting for new messages
		xreadgroupBuffer: vi.fn(async () => new Promise<unknown>(() => {})),
	};

	return client;
};

test('pubsub with custom encoding', async () => {
	const encode = vi.fn((data) => data);

	const broker = new PubSubRedisBroker(mockRedisClient, { encode, name: 'yeet', group: 'group' });
	await broker.publish('test', 'test');
	expect(encode).toHaveBeenCalledWith('test');
});

const createBroker = (client: ReturnType<typeof createMockClient>) =>
	new PubSubRedisBroker<Record<string, any>>(client as unknown as Redis, {
		group: 'group',
		maxDeliveredTimes: 3,
		messageIdleTime: 1_000,
		name: 'consumer',
	});

describe('unacknowledged messages', () => {
	const id = Buffer.from('1-0');
	test.each(['consumer', 'other-consumer'])('claims and emits a message owned by %s', async (owner) => {
		const client = createMockClient();
		client.xpending.mockResolvedValueOnce([['1-0', owner, 5_000, 2]]);
		client.xclaimBuffer.mockResolvedValueOnce([[id, [Buffer.from('data'), DefaultBrokerOptions.encode('hello')]]]);

		const broker = createBroker(client);
		const listener = vi.fn();
		broker.on('test', listener);
		await broker.subscribe(['test']);

		await vi.waitFor(() => expect(listener).toHaveBeenCalledOnce());
		expect(listener.mock.calls[0]![0].data).toBe('hello');
		// No JUSTID, as it prevents the delivery count from being incremented
		expect(client.xclaimBuffer).toHaveBeenCalledExactlyOnceWith('test', 'group', 'consumer', 1_000, '1-0');
	});

	test.each([[[]], [[null]]])('skips a message that could not be claimed (%j)', async (claimed) => {
		const client = createMockClient();
		client.xpending.mockResolvedValueOnce([['1-0', 'other-consumer', 5_000, 1]]);
		client.xclaimBuffer.mockResolvedValueOnce(claimed);

		const broker = createBroker(client);
		const listener = vi.fn();
		const errorListener = vi.fn();
		broker.on('test', listener);
		broker.on('error', errorListener);
		await broker.subscribe(['test']);

		await vi.waitFor(() => expect(client.xreadgroupBuffer).toHaveBeenCalled());
		expect(listener).not.toHaveBeenCalled();
		expect(errorListener).not.toHaveBeenCalled();
	});

	test('drops a message that reached the delivery limit', async () => {
		const client = createMockClient();
		client.xpending.mockResolvedValueOnce([['1-0', 'consumer', 5_000, 3]]);

		const broker = createBroker(client);
		await broker.subscribe(['test']);

		await vi.waitFor(() => expect(client.xack).toHaveBeenCalledExactlyOnceWith('test', 'group', '1-0'));
		expect(client.xclaimBuffer).not.toHaveBeenCalled();
	});
});
