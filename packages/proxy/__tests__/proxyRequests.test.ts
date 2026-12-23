import { createServer } from 'node:http';
import { REST } from '@discordjs/rest';
import supertest from 'supertest';
import { MockAgent, setGlobalDispatcher, type Interceptable } from 'undici';
import type { MockInterceptor } from 'undici/types/mock-interceptor.js';
import { beforeEach, afterAll, afterEach, test, expect } from 'vitest';
import { proxyRequests } from '../src/index.js';

let mockAgent: MockAgent;
let mockPool: Interceptable;

const responseOptions: MockInterceptor.MockResponseOptions = {
	headers: {
		'content-type': 'application/json',
	},
};

const api = new REST().setToken('A-Very-Fake-Token');
const server = createServer(proxyRequests(api));

beforeEach(() => {
	mockAgent = new MockAgent();
	mockAgent.disableNetConnect(); // prevent actual requests to Discord
	setGlobalDispatcher(mockAgent); // enabled the mock client to intercept requests

	mockPool = mockAgent.get('https://discord.com');
	api.setAgent(mockAgent);
});

afterEach(async () => {
	await mockAgent.close();
});

afterAll(() => {
	server.close();
});

test('simple GET', async () => {
	mockPool
		.intercept({
			path: '/api/v10/simpleGet',
			method: 'GET',
		})
		.reply(() => ({
			data: { test: true },
			statusCode: 200,
			responseOptions: {
				...responseOptions,
				headers: {
					...responseOptions.headers,
					'x-ratelimit-limit': '10',
				},
			},
		}));

	const res = await supertest(server).get('/api/v10/simpleGet');
	const headers = res.headers as Record<string, string>;

	expect(headers['content-type']).toEqual(expect.stringMatching(/^application\/json/));
	// Ratelimit headers should be dropped
	expect(headers).not.toHaveProperty('x-ratelimit-limit');
	expect(res.statusCode).toEqual(200);
	expect(res.body).toStrictEqual({ test: true });
});

test('failed request', async () => {
	mockPool
		.intercept({
			path: '/api/v10/simpleGet',
			method: 'GET',
		})
		.reply(() => ({
			data: { code: 404, message: 'Not Found' },
			statusCode: 404,
			responseOptions,
		}));

	const res = await supertest(server).get('/api/v10/simpleGet');
	const headers = res.headers as Record<string, string>;

	expect(headers['content-type']).toEqual(expect.stringMatching(/^application\/json/));
	expect(res.statusCode).toEqual(404);
	expect(res.body).toStrictEqual({ code: 404, message: 'Not Found' });
});

test('rate limited request that the ratelimit headers do not account for', async () => {
	const rejectingApi = new REST({ offset: 0, rejectOnRateLimit: true }).setAgent(mockAgent);

	mockPool
		.intercept({
			path: '/api/v10/simpleGet',
			method: 'GET',
		})
		.reply(() => ({
			data: { message: 'You are being rate limited.', retry_after: 1_800, global: false },
			statusCode: 429,
			responseOptions: {
				...responseOptions,
				headers: {
					...responseOptions.headers,
					'retry-after': '1800',
					'x-ratelimit-limit': '5',
					'x-ratelimit-remaining': '4',
					'x-ratelimit-reset-after': '1',
					'x-ratelimit-scope': 'shared',
				},
			},
		}));

	const res = await supertest(createServer(proxyRequests(rejectingApi))).get('/api/v10/simpleGet');
	const headers = res.headers as Record<string, string>;

	expect(res.statusCode).toEqual(429);
	expect(headers['retry-after']).toEqual('1800');
	expect(headers['x-ratelimit-scope']).toEqual('shared');
});
