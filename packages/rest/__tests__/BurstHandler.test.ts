/* eslint-disable promise/prefer-await-to-then */
import { MockAgent, Response, setGlobalDispatcher } from 'undici';
import type { Interceptable, MockInterceptor } from 'undici/types/mock-interceptor.js';
import { beforeEach, afterEach, test, expect, vitest } from 'vitest';
import { DiscordAPIError, RateLimitError, REST, BurstHandlerMajorIdKey } from '../src/index.js';
import { BurstHandler } from '../src/lib/handlers/BurstHandler.js';
import { genPath } from './util.js';

const callbackKey = `Global(POST:/interactions/:id/:token/callback):${BurstHandlerMajorIdKey}`;
const callbackPath = new RegExp(genPath('/interactions/[0-9]{17,19}/.+/callback'));

const api = new REST();

let mockAgent: MockAgent;
let mockPool: Interceptable;
let serverOutage = true;

beforeEach(() => {
	mockAgent = new MockAgent();
	mockAgent.disableNetConnect();
	setGlobalDispatcher(mockAgent);

	mockPool = mockAgent.get('https://discord.com');
	api.setAgent(mockAgent);
});

afterEach(async () => {
	await mockAgent.close();
});

// @discordjs/rest uses the `content-type` header to detect whether to parse
// the response as JSON or as an ArrayBuffer.
const responseOptions: MockInterceptor.MockResponseOptions = {
	headers: {
		'content-type': 'application/json',
	},
};

test('Interaction callback creates burst handler', async () => {
	mockPool.intercept({ path: callbackPath, method: 'POST' }).reply(200);

	expect(api.handlers.get(callbackKey)).toBe(undefined);
	expect(
		await api.post('/interactions/1234567890123456789/totallyarealtoken/callback', {
			auth: false,
			body: { type: 4, data: { content: 'Reply' } },
		}),
	).toBeInstanceOf(ArrayBuffer);
	expect(api.handlers.get(callbackKey)).toBeInstanceOf(BurstHandler);
});

test('Requests are handled in bursts', async () => {
	const { promise: responsesReady, resolve: releaseResponses } = Promise.withResolvers<undefined>();
	const makeRequest = vitest.fn(async () => {
		await responsesReady;
		return new Response(null, { status: 200 });
	});
	const burstApi = new REST({ makeRequest });

	const requests = Promise.all([
		burstApi.post('/interactions/1234567890123456789/totallyarealtoken/callback', {
			auth: false,
			body: { type: 4, data: { content: 'Reply1' } },
		}),
		burstApi.post('/interactions/2345678901234567890/anotherveryrealtoken/callback', {
			auth: false,
			body: { type: 4, data: { content: 'Reply2' } },
		}),
		burstApi.post('/interactions/3456789012345678901/nowaytheresanotherone/callback', {
			auth: false,
			body: { type: 4, data: { content: 'Reply3' } },
		}),
	]);

	try {
		// All requests must start while every response is still pending.
		await vitest.waitFor(() => expect(makeRequest).toHaveBeenCalledTimes(3));
	} finally {
		releaseResponses(undefined);
		await requests;
	}
});

test('Handle 404', async () => {
	mockPool
		.intercept({ path: callbackPath, method: 'POST' })
		.reply(404, { message: 'Unknown interaction', code: 10_062 }, responseOptions);

	const promise = api.post('/interactions/1234567890123456788/definitelynotarealinteraction/callback', {
		auth: false,
		body: { type: 4, data: { content: 'Malicious' } },
	});
	await expect(promise).rejects.toThrow('Unknown interaction');
	await expect(promise).rejects.toBeInstanceOf(DiscordAPIError);
});

let unexpected429 = true;
test('Handle unexpected 429', async () => {
	mockPool
		.intercept({
			path: callbackPath,
			method: 'POST',
		})
		.reply(() => {
			if (unexpected429) {
				unexpected429 = false;
				return {
					statusCode: 429,
					data: '',
					responseOptions: {
						headers: {
							'retry-after': '1',
							via: '1.1 google',
						},
					},
				};
			}

			return {
				statusCode: 200,
				data: { test: true },
				responseOptions,
			};
		})
		.times(2);

	const previous = performance.now();
	let firstResolvedTime: number;
	const unexpectedLimit = api
		.post('/interactions/1234567890123456789/totallyarealtoken/callback', {
			auth: false,
			body: { type: 4, data: { content: 'Reply' } },
		})
		.then((res) => {
			firstResolvedTime = performance.now();
			return res;
		});

	expect(await unexpectedLimit).toStrictEqual({ test: true });
	expect(firstResolvedTime!).toBeGreaterThanOrEqual(previous + 1_000);
});

test('rejectOnRateLimit rejects on an unexpected 429', async () => {
	mockPool
		.intercept({
			path: callbackPath,
			method: 'POST',
		})
		.reply(() => ({
			statusCode: 429,
			data: '',
			responseOptions: {
				headers: {
					'retry-after': '1',
					via: '1.1 google',
				},
			},
		}))
		.times(1);

	const promise = api.post('/interactions/1234567890123456789/totallyarealtoken/callback', {
		auth: false,
		body: { type: 4, data: { content: 'Reply' } },
		rejectOnRateLimit: true,
	});

	await expect(promise).rejects.toBeInstanceOf(RateLimitError);
});

test('maxRateLimitRetries caps the retries of a burst request', async () => {
	mockPool
		.intercept({
			path: callbackPath,
			method: 'POST',
		})
		.reply(() => ({
			statusCode: 429,
			data: '',
			responseOptions: {
				headers: {
					'retry-after': '0',
					via: '1.1 google',
				},
			},
		}))
		.times(3);

	const limitedApi = new REST({ maxRateLimitRetries: 2 });
	limitedApi.setAgent(mockAgent);

	const promise = limitedApi.post('/interactions/1234567890123456789/totallyarealtoken/callback', {
		auth: false,
		body: { type: 4, data: { content: 'Reply' } },
	});

	await expect(promise).rejects.toBeInstanceOf(RateLimitError);
});

test('server responding too slow', async () => {
	const api2 = new REST({ timeout: 1 }).setToken('A-Very-Really-Real-Token');

	api2.setAgent(mockAgent);

	mockPool
		.intercept({
			path: callbackPath,
			method: 'POST',
		})
		.reply(200, '')
		.delay(100)
		.times(10);

	const promise = api2.post('/interactions/1234567890123456789/totallyarealtoken/callback', {
		auth: false,
		body: { type: 4, data: { content: 'Reply' } },
	});

	await expect(promise).rejects.toThrow('aborted');
}, 1_000);

test('Handle temp server outage', async () => {
	mockPool
		.intercept({
			path: callbackPath,
			method: 'POST',
		})
		.reply(() => {
			if (serverOutage) {
				serverOutage = false;

				return {
					statusCode: 500,
					data: '',
				};
			}

			return {
				statusCode: 200,
				data: { test: true },
				responseOptions,
			};
		})
		.times(2);

	expect(
		await api.post('/interactions/1234567890123456789/totallyarealtoken/callback', {
			auth: false,
			body: { type: 4, data: { content: 'Reply' } },
		}),
	).toStrictEqual({ test: true });
});
