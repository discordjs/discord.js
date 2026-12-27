import { Buffer } from 'node:buffer';
import type { Redis } from 'ioredis';
import { describe, test, expect, vi } from 'vitest';
import { DefaultBrokerOptions, PubSubRedisBroker, RPCRedisBroker } from '../src/index.js';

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
		duplicate: vi.fn(() => client),
		on: vi.fn(),
		publish: vi.fn(),
		xack: vi.fn(),
		xclaimBuffer: vi.fn(),
		xgroup: vi.fn(),
		xpending: vi.fn().mockResolvedValue([]),
		xrangeBuffer: vi.fn(),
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

describe('RPCRedisBroker', () => {
	const id = Buffer.from('1-0');
	const message = [id, [Buffer.from('data'), DefaultBrokerOptions.encode('request')]];

	const expectRequestToBeHandled = async (client: ReturnType<typeof createMockClient>) => {
		const broker = new RPCRedisBroker<Record<string, any>, Record<string, any>>(client as unknown as Redis, {
			group: 'group',
			name: 'consumer',
		});
		const listener = vi.fn();
		const groupListener = vi.fn();
		broker.on('testcall', listener);
		broker.on('group', groupListener);

		await broker.subscribe(['testcall']);
		await vi.waitFor(() => expect(listener).toHaveBeenCalledOnce());
		expect(groupListener).not.toHaveBeenCalled();

		const { ack, data, reply } = listener.mock.calls[0]![0];
		expect(data).toBe('request');

		await ack();
		expect(client.xack).toHaveBeenCalledExactlyOnceWith('testcall', 'group', id);

		await reply('response');
		expect(client.publish).toHaveBeenCalledExactlyOnceWith('testcall:1-0', DefaultBrokerOptions.encode('response'));
	};

	test('emits new messages', async () => {
		const client = createMockClient();
		client.xreadgroupBuffer.mockResolvedValueOnce([[Buffer.from('testcall'), [message]]]);

		await expectRequestToBeHandled(client);
	});

	test('emits recovered messages', async () => {
		const client = createMockClient();
		client.xpending.mockResolvedValueOnce([['1-0', 'other-consumer', 5_000, 1]]);
		client.xclaimBuffer.mockResolvedValueOnce([id]);
		client.xrangeBuffer.mockResolvedValueOnce([message]);

		await expectRequestToBeHandled(client);
	});
});
