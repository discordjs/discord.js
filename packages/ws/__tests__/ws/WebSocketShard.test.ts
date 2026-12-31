/* eslint-disable id-length */
import { Buffer } from 'node:buffer';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { constants, createDeflate } from 'node:zlib';
import { GatewayDispatchEvents, GatewayOpcodes } from 'discord-api-types/v10';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { WebSocketServer, type WebSocket } from 'ws';
import { CompressionMethod, WebSocketManager, WebSocketShardEvents } from '../../src/index.js';
import { mockGatewayInformation } from '../gateway.mock.js';

const messageCount = 50;

let server: WebSocketServer;
let manager: WebSocketManager;
let url: string;
let requestURL: string | undefined;

function createCompressor() {
	const deflate = createDeflate();
	const chunks: Buffer[] = [];
	deflate.on('data', (chunk: Buffer) => chunks.push(chunk));

	return async (payload: unknown) => {
		deflate.write(JSON.stringify(payload));
		await new Promise<void>((resolve) => {
			deflate.flush(constants.Z_SYNC_FLUSH, resolve);
		});
		return Buffer.concat(chunks.splice(0));
	};
}

function mockGateway(afterReady?: (socket: WebSocket, compress: ReturnType<typeof createCompressor>) => Promise<void>) {
	server.on('connection', async (socket, request) => {
		requestURL = request.url;
		const compress = createCompressor();

		socket.on('message', async (data) => {
			if (JSON.parse(data.toString()).op !== GatewayOpcodes.Identify) {
				return;
			}

			socket.send(
				await compress({
					op: GatewayOpcodes.Dispatch,
					t: GatewayDispatchEvents.Ready,
					s: 1,
					d: { session_id: 'session', resume_gateway_url: url },
				}),
			);
			await afterReady?.(socket, compress);
		});

		socket.send(await compress({ op: GatewayOpcodes.Hello, d: { heartbeat_interval: 45_000 } }));
	});
}

beforeEach(async () => {
	server = new WebSocketServer({ host: '127.0.0.1', port: 0 });
	await once(server, 'listening');
	url = `ws://127.0.0.1:${(server.address() as AddressInfo).port}`;
	requestURL = undefined;
});

afterEach(async () => {
	await manager.destroy();
	for (const client of server.clients) {
		client.terminate();
	}

	server.close();
});

describe.each([
	['zlib-sync', CompressionMethod.ZlibSync],
	['zinflate', CompressionMethod.Zinflate],
])('transport compression with %s', (_, compression) => {
	beforeEach(() => {
		manager = new WebSocketManager({ token: 'A-Very-Fake-Token', intents: 0, compression });
	});

	test('decompresses messages, including ones split across frames', async () => {
		const expected = Array.from({ length: messageCount }, (_, index) => `é🎉${'x'.repeat(index * 100)}`);

		mockGateway(async (socket, compress) => {
			for (const [index, content] of expected.entries()) {
				const packet = await compress({
					op: GatewayOpcodes.Dispatch,
					t: GatewayDispatchEvents.MessageCreate,
					s: index + 2,
					d: { content },
				});

				if (index % 2 === 0) {
					socket.send(packet);
				} else {
					socket.send(packet.subarray(0, 5));
					socket.send(packet.subarray(5));
				}
			}
		});

		const received: string[] = [];
		const done = new Promise<void>((resolve) => {
			manager.on(WebSocketShardEvents.Dispatch, (payload) => {
				if (payload.t === GatewayDispatchEvents.MessageCreate && received.push(payload.d.content) === messageCount) {
					resolve();
				}
			});
		});

		await manager.connect({ gatewayInformation: { ...mockGatewayInformation, url } });
		await done;

		expect(new URL(requestURL!, url).searchParams.get('compress')).toBe('zlib-stream');
		expect(received).toEqual(expected);
	});

	test('emits an error for corrupted data', async () => {
		mockGateway();

		const error = new Promise<Error>((resolve) => {
			manager.on(WebSocketShardEvents.Error, (error) => resolve(error));
		});

		await manager.connect({ gatewayInformation: { ...mockGatewayInformation, url } });
		for (const client of server.clients) {
			client.send(Buffer.alloc(16, 0xff));
		}

		await expect(error).resolves.toMatchObject({ code: 'Z_DATA_ERROR', errno: -3 });
	});
});
