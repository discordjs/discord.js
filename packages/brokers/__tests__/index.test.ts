import type Redis from 'ioredis';
import { describe, test, expect, vi } from 'vitest';
import { kUseRandomGroupName, PubSubRedisBroker } from '../src/index.js';

const mockRedisClient = {
	xadd: vi.fn(),
	duplicate: vi.fn(() => mockRedisClient),
} as unknown as Redis;

const createMockClient = () => {
	const client = {
		disconnect: vi.fn(),
		duplicate: vi.fn(() => client),
		pipeline: vi.fn(() => ({ exec: vi.fn() })),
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

describe('unsubscribe', () => {
	test('destroys a randomly named group', async () => {
		const client = createMockClient();
		const broker = new PubSubRedisBroker(client as unknown as Redis, { group: kUseRandomGroupName, name: 'consumer' });
		await broker.subscribe(['test']);
		const group = client.xgroup.mock.calls[0]![2];

		await broker.unsubscribe(['test']);
		expect(client.pipeline).toHaveBeenCalledExactlyOnceWith([['xgroup', 'destroy', 'test', group]]);
	});

	test('only removes the consumer from a named group', async () => {
		const client = createMockClient();
		const broker = new PubSubRedisBroker(client as unknown as Redis, { group: 'group', name: 'consumer' });
		await broker.subscribe(['test']);

		await broker.unsubscribe(['test']);
		expect(client.pipeline).toHaveBeenCalledExactlyOnceWith([['xgroup', 'delconsumer', 'test', 'group', 'consumer']]);
	});

	test('keeps polling the other events when a pending read is interrupted', async () => {
		const client = createMockClient();
		let interrupt!: (error: Error) => void;
		client.xreadgroupBuffer.mockImplementationOnce(
			async () =>
				new Promise((_resolve, reject) => {
					interrupt = reject;
				}),
		);
		const broker = new PubSubRedisBroker(client as unknown as Redis, { group: kUseRandomGroupName, name: 'consumer' });
		const errorListener = vi.fn();
		broker.on('error', errorListener);
		await broker.subscribe(['first', 'second']);
		await vi.waitFor(() => expect(client.xreadgroupBuffer).toHaveBeenCalledOnce());

		await broker.unsubscribe(['first']);
		interrupt(new Error('NOGROUP'));

		await vi.waitFor(() => expect(client.xreadgroupBuffer).toHaveBeenCalledTimes(2));
		expect(client.xreadgroupBuffer.mock.lastCall).toContain('second');
		expect(client.xreadgroupBuffer.mock.lastCall).not.toContain('first');
		expect(errorListener).not.toHaveBeenCalled();
	});
});
