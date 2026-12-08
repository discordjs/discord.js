/* eslint-disable id-length */
/* eslint-disable promise/prefer-await-to-then */
import { getEventListeners } from 'node:events';
import { MockAgent, Response, setGlobalDispatcher } from 'undici';
import type { Interceptable, MockInterceptor } from 'undici/types/mock-interceptor.js';
import { beforeEach, afterEach, test, expect, vitest } from 'vitest';
import type { RESTOptions } from '../src/index.js';
import { DiscordAPIError, HTTPError, RateLimitError, REST, RESTEvents } from '../src/index.js';
import { genPath } from './util.js';

let mockAgent: MockAgent;
let mockPool: Interceptable;

const api = new REST({ timeout: 2_000, offset: 5 }).setToken('A-Very-Fake-Token');
const invalidAuthApi = new REST({ timeout: 2_000 }).setToken('Definitely-Not-A-Fake-Token');
const rateLimitErrorApi = new REST({
	rejectOnRateLimit: (rateLimitData) => rateLimitData.route.startsWith('/channels'),
}).setToken('Obviously-Not-A-Fake-Token');

beforeEach(() => {
	mockAgent = new MockAgent();
	mockAgent.disableNetConnect();
	setGlobalDispatcher(mockAgent);

	mockPool = mockAgent.get('https://discord.com');
	api.setAgent(mockAgent);
	invalidAuthApi.setAgent(mockAgent);
	rateLimitErrorApi.setAgent(mockAgent);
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

let resetAfter = 0;
let sublimitResetAfter = 0;
let retryAfter = 0;
let sublimitRequests = 0;
let sublimitHits = 0;
let serverOutage = true;
let unexpected429 = true;
let unexpected429cf = true;
let optOut429 = true;
const sublimitIntervals: {
	reset: NodeJS.Timeout | null;
	retry: NodeJS.Timeout | null;
} = {
	reset: null,
	retry: null,
};

const sublimit = { body: { name: 'newname' } };
const noSublimit = { body: { bitrate: 40_000 } };

function startSublimitIntervals() {
	if (!sublimitIntervals.reset) {
		sublimitResetAfter = Date.now() + 250;
		sublimitIntervals.reset = setInterval(() => {
			sublimitRequests = 0;
			sublimitResetAfter = Date.now() + 250;
		}, 250);
	}

	if (!sublimitIntervals.retry) {
		retryAfter = Date.now() + 1_000;
		sublimitIntervals.retry = setInterval(() => {
			sublimitHits = 0;
			retryAfter = Date.now() + 1_000;
		}, 1_000);
	}
}

// This is tested first to ensure the count remains accurate
test('Significant Invalid Requests', async () => {
	mockPool
		.intercept({
			path: genPath('/badRequest'),
			method: 'GET',
		})
		.reply(403, { message: 'Missing Permissions', code: 50_013 }, responseOptions)
		.times(10);

	const invalidListener = vitest.fn();
	const invalidListener2 = vitest.fn();
	api.on(RESTEvents.InvalidRequestWarning, invalidListener);
	// Ensure listeners on REST do not get double added
	api.on(RESTEvents.InvalidRequestWarning, invalidListener2);
	api.off(RESTEvents.InvalidRequestWarning, invalidListener2);

	const [a, b, c, d, e] = [
		api.get('/badRequest'),
		api.get('/badRequest'),
		api.get('/badRequest'),
		api.get('/badRequest'),
		api.get('/badRequest'),
	];
	await expect(a).rejects.toThrow('Missing Permissions');
	await expect(b).rejects.toThrow('Missing Permissions');
	await expect(c).rejects.toThrow('Missing Permissions');
	await expect(d).rejects.toThrow('Missing Permissions');
	await expect(e).rejects.toThrow('Missing Permissions');
	expect(invalidListener).toHaveBeenCalledTimes(0);
	api.options.invalidRequestWarningInterval = 2;

	const [f, g, h, i, j] = [
		api.get('/badRequest'),
		api.get('/badRequest'),
		api.get('/badRequest'),
		api.get('/badRequest'),
		api.get('/badRequest'),
	];
	await expect(f).rejects.toThrow('Missing Permissions');
	await expect(g).rejects.toThrow('Missing Permissions');
	await expect(h).rejects.toThrow('Missing Permissions');
	await expect(i).rejects.toThrow('Missing Permissions');
	await expect(j).rejects.toThrow('Missing Permissions');
	expect(invalidListener).toHaveBeenCalledTimes(3);
	api.off(RESTEvents.InvalidRequestWarning, invalidListener);
});

test('Handle standard rate limits', async () => {
	mockPool
		.intercept({
			path: genPath('/standard'),
			method: 'GET',
		})
		.reply(() => {
			const response = Date.now() >= resetAfter ? 204 : 429;
			resetAfter = Date.now() + 250;

			if (response === 204) {
				return {
					statusCode: 204,
					data: '',
					responseOptions: {
						headers: {
							'x-ratelimit-limit': '1',
							'x-ratelimit-remaining': '0',
							'x-ratelimit-reset-after': ((resetAfter - Date.now()) / 1_000).toString(),
							'x-ratelimit-bucket': '80c17d2f203122d936070c88c8d10f33',
							via: '1.1 google',
						},
					},
				};
			}

			return {
				statusCode: 429,
				data: {
					limit: '1',
					remaining: '0',
					resetAfter: (resetAfter / 1_000).toString(),
					bucket: '80c17d2f203122d936070c88c8d10f33',
					retryAfter: (resetAfter - Date.now()).toString(),
				},
				responseOptions: {
					headers: {
						'x-ratelimit-limit': '1',
						'x-ratelimit-remaining': '0',
						'x-ratelimit-reset-after': ((resetAfter - Date.now()) / 1_000).toString(),
						'x-ratelimit-bucket': '80c17d2f203122d936070c88c8d10f33',
						'retry-after': (resetAfter - Date.now()).toString(),
						via: '1.1 google',
					},
				},
			};
		})
		.times(3);

	const [a, b, c] = [api.get('/standard'), api.get('/standard'), api.get('/standard')];
	const uint8 = new Uint8Array();

	expect(new Uint8Array((await a) as ArrayBuffer)).toStrictEqual(uint8);
	const previous1 = performance.now();
	expect(new Uint8Array((await b) as ArrayBuffer)).toStrictEqual(uint8);
	const previous2 = performance.now();
	expect(new Uint8Array((await c) as ArrayBuffer)).toStrictEqual(uint8);
	const now = performance.now();
	expect(previous2).toBeGreaterThanOrEqual(previous1 + 200);
	expect(now).toBeGreaterThanOrEqual(previous2 + 200);
});

test('Handle sublimits', async () => {
	mockPool
		.intercept({
			path: genPath('/channels/:id'),
			method: 'PATCH',
		})
		.reply((from) => {
			const body = JSON.parse(from.body as string) as Record<string, unknown>;

			if ('name' in body || 'topic' in body) {
				sublimitHits += 1;
				sublimitRequests += 1;
				const response = 2 - sublimitHits >= 0 && 10 - sublimitRequests >= 0 ? 200 : 429;
				startSublimitIntervals();

				if (response === 200) {
					return {
						statusCode: 200,
						data: '',
						responseOptions: {
							headers: {
								'x-ratelimit-limit': '10',
								'x-ratelimit-remaining': `${10 - sublimitRequests}`,
								'x-ratelimit-reset-after': ((sublimitResetAfter - Date.now()) / 1_000).toString(),
								via: '1.1 google',
							},
						},
					};
				}

				return {
					statusCode: 429,
					data: {
						limit: '10',
						remaining: `${10 - sublimitRequests}`,
						resetAfter: (sublimitResetAfter / 1_000).toString(),
						retryAfter: ((retryAfter - Date.now()) / 1_000).toString(),
					},
					responseOptions: {
						headers: {
							'x-ratelimit-limit': '10',
							'x-ratelimit-remaining': `${10 - sublimitRequests}`,
							'x-ratelimit-reset-after': ((sublimitResetAfter - Date.now()) / 1_000).toString(),
							'retry-after': ((retryAfter - Date.now()) / 1_000).toString(),
							via: '1.1 google',
							...responseOptions.headers,
						},
					},
				};
			} else if (!('name' in body) && !('topic' in body)) {
				sublimitRequests += 1;
				const response = 10 - sublimitRequests >= 0 ? 200 : 429;
				startSublimitIntervals();

				if (response === 200) {
					return {
						statusCode: 200,
						data: '',
						responseOptions: {
							headers: {
								'x-ratelimit-limit': '10',
								'x-ratelimit-remaining': `${10 - sublimitRequests}`,
								'x-ratelimit-reset-after': ((sublimitResetAfter - Date.now()) / 1_000).toString(),
								via: '1.1 google',
							},
						},
					};
				}

				return {
					statusCode: 429,
					data: {
						limit: '10',
						remaining: `${10 - sublimitRequests}`,
						resetAfter: (sublimitResetAfter / 1_000).toString(),
						retryAfter: ((sublimitResetAfter - Date.now()) / 1_000).toString(),
					},
					responseOptions: {
						headers: {
							'x-ratelimit-limit': '10',
							'x-ratelimit-remaining': `${10 - sublimitRequests}`,
							'x-ratelimit-reset-after': ((sublimitResetAfter - Date.now()) / 1_000).toString(),
							'retry-after': ((sublimitResetAfter - Date.now()) / 1_000).toString(),
							via: '1.1 google',
							...responseOptions.headers,
						},
					},
				};
			}

			return {
				statusCode: 420,
				data: 'Oh no',
			};
		})
		.persist();

	// Return the current time on these results as their response does not indicate anything
	// Queue all requests, don't wait, to allow retroactive check
	const [aP, bP, cP, dP, eP] = [
		api.patch('/channels/:id', sublimit).then(() => Date.now()),
		api.patch('/channels/:id', sublimit).then(() => Date.now()),
		api.patch('/channels/:id', sublimit).then(() => Date.now()), // Limit hits
		api.patch('/channels/:id', noSublimit).then(() => Date.now()), // Ensure normal request passes
		api.patch('/channels/:id', sublimit).then(() => Date.now()), // For retroactive check
	];

	const [a, b, c, d] = await Promise.all([aP, bP, cP, dP]);

	const [f, g] = await Promise.all([
		api.patch('/channels/:id', sublimit).then(() => Date.now()),
		api.patch('/channels/:id', noSublimit).then(() => Date.now()),
	]); // For additional sublimited checks

	const e = await eP;

	expect(a).toBeLessThanOrEqual(b);
	expect(b).toBeLessThanOrEqual(c);
	expect(d).toBeLessThanOrEqual(c);
	expect(c).toBeLessThanOrEqual(e);
	expect(d).toBeLessThanOrEqual(e);
	expect(e).toBeLessThanOrEqual(f);
	expect(e).toBeLessThanOrEqual(g);
	expect(g).toBeLessThanOrEqual(f);

	clearInterval(sublimitIntervals.reset!);
	clearInterval(sublimitIntervals.retry!);

	// Reject on RateLimit
	const [aP2, bP2, cP2] = [
		rateLimitErrorApi.patch('/channels/:id', sublimit),
		rateLimitErrorApi.patch('/channels/:id', sublimit),
		rateLimitErrorApi.patch('/channels/:id', sublimit),
	];
	await expect(aP2).resolves;
	await expect(bP2).rejects.toThrow();
	await expect(bP2).rejects.toBeInstanceOf(RateLimitError);
	await expect(cP2).rejects.toThrow();
	await expect(cP2).rejects.toBeInstanceOf(RateLimitError);
});

test('Handle unexpected 429', async () => {
	mockPool
		.intercept({
			path: genPath('/unexpected'),
			method: 'GET',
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
		.times(3);

	const previous = performance.now();
	let firstResolvedTime: number;
	let secondResolvedTime: number;
	const unexpectedSublimit = api.get('/unexpected').then((res) => {
		firstResolvedTime = performance.now();
		return res;
	});
	const queuedSublimit = api.get('/unexpected').then((res) => {
		secondResolvedTime = performance.now();
		return res;
	});

	expect(await unexpectedSublimit).toStrictEqual({ test: true });
	expect(await queuedSublimit).toStrictEqual({ test: true });
	expect(performance.now()).toBeGreaterThanOrEqual(previous + 1_000);
	// @ts-expect-error: This is intentional
	expect(secondResolvedTime).toBeGreaterThan(firstResolvedTime);
});

test('Handle unexpected 429 cloudflare', async () => {
	mockPool
		.intercept({
			path: genPath('/unexpected-cf'),
			method: 'GET',
		})
		.reply(() => {
			if (unexpected429cf) {
				unexpected429cf = false;

				return {
					statusCode: 429,
					data: '',
					responseOptions: {
						headers: {
							'retry-after': '1',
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
		.times(2); // twice because it re-runs the request after first 429

	const previous = Date.now();
	expect(await api.get('/unexpected-cf')).toStrictEqual({ test: true });
	expect(Date.now()).toBeGreaterThanOrEqual(previous + 1_000);
});

test('rejectOnRateLimit rejects on the pre-emptive throttle', async () => {
	mockPool
		.intercept({
			path: genPath('/preemptive'),
			method: 'GET',
		})
		.reply(() => ({
			statusCode: 200,
			data: { test: true },
			responseOptions: {
				headers: {
					...responseOptions.headers,
					'x-ratelimit-limit': '1',
					'x-ratelimit-remaining': '0',
					'x-ratelimit-reset-after': '0.5',
					via: '1.1 google',
				},
			},
		}))
		.times(1);

	expect(await api.get('/preemptive')).toStrictEqual({ test: true });
	await expect(api.get('/preemptive', { rejectOnRateLimit: true })).rejects.toBeInstanceOf(RateLimitError);
});

test('Requests made with different tokens do not share a rate limit', async () => {
	mockPool
		.intercept({
			path: genPath('/per-token'),
			method: 'GET',
		})
		.reply(() => ({
			statusCode: 200,
			data: { test: true },
			responseOptions: {
				headers: {
					...responseOptions.headers,
					'x-ratelimit-limit': '1',
					'x-ratelimit-remaining': '0',
					'x-ratelimit-reset-after': '5',
					'x-ratelimit-bucket': 'abcdef',
				},
			},
		}))
		.times(4);

	const first = { auth: { prefix: 'Bearer' as const, token: 'First-Fake-User-Token' } };
	const second = { auth: { prefix: 'Bearer' as const, token: 'Second-Fake-User-Token' } };

	expect(await api.get('/per-token', first)).toStrictEqual({ test: true });
	expect(await api.get('/per-token', second)).toStrictEqual({ test: true });

	expect(await api.get('/per-token', { ...first, rejectOnRateLimit: true })).toStrictEqual({ test: true });
	expect(await api.get('/per-token', { ...second, rejectOnRateLimit: true })).toStrictEqual({ test: true });

	// each token is still throttled on its own
	await expect(api.get('/per-token', { ...first, rejectOnRateLimit: true })).rejects.toBeInstanceOf(RateLimitError);
});

test('rejectOnRateLimit rejects on an unexpected 429', async () => {
	mockPool
		.intercept({
			path: genPath('/reject-429'),
			method: 'GET',
		})
		.reply(() => ({
			statusCode: 429,
			data: '',
			responseOptions: {
				headers: {
					'retry-after': '1',
					'x-ratelimit-scope': 'shared',
					via: '1.1 google',
				},
			},
		}))
		.times(1);

	const rejectOnRateLimit = vitest.fn(() => true);

	await expect(api.get('/reject-429', { rejectOnRateLimit })).rejects.toBeInstanceOf(RateLimitError);

	expect(rejectOnRateLimit).toHaveBeenCalledTimes(1);
	expect(rejectOnRateLimit).toHaveBeenCalledWith(
		expect.objectContaining({
			global: false,
			method: 'GET',
			route: '/reject-429',
			majorParameter: 'global',
			// 1_005 because of `offset: 5`
			retryAfter: 1_005,
			sublimitTimeout: 1_005,
			scope: 'shared',
		}),
	);
});

test('Per-call rejectOnRateLimit takes precedence over the instance-wide one', async () => {
	mockPool
		.intercept({
			path: genPath('/channels/1111111111111111111'),
			method: 'GET',
		})
		.reply(() => ({
			statusCode: 429,
			data: '',
			responseOptions: { headers: { 'retry-after': '1', via: '1.1 google' } },
		}))
		.times(1);

	mockPool
		.intercept({
			path: genPath('/channels/2222222222222222222'),
			method: 'GET',
		})
		.reply(() => {
			if (optOut429) {
				optOut429 = false;

				return {
					statusCode: 429,
					data: '',
					responseOptions: { headers: { 'retry-after': '1', via: '1.1 google' } },
				};
			}

			return { statusCode: 200, data: { test: true }, responseOptions };
		})
		.times(2);

	await expect(rateLimitErrorApi.get('/channels/1111111111111111111')).rejects.toBeInstanceOf(RateLimitError);

	const previous = performance.now();
	expect(await rateLimitErrorApi.get('/channels/2222222222222222222', { rejectOnRateLimit: false })).toStrictEqual({
		test: true,
	});
	expect(performance.now()).toBeGreaterThanOrEqual(previous + 1_000);
});

test('maxRateLimitRetries rejects after the configured number of 429 retries', async () => {
	const makeRequest = vitest.fn(
		async () =>
			new Response(null, {
				status: 429,
				headers: { 'retry-after': '0', 'x-ratelimit-scope': 'shared' },
			}),
	);
	const limitedApi = new REST({
		hashSweepInterval: 0,
		handlerSweepInterval: 0,
		makeRequest,
		maxRateLimitRetries: 2,
		offset: 0,
	}).setToken('A-Very-Fake-Token');

	await expect(limitedApi.get('/limit-429')).rejects.toBeInstanceOf(RateLimitError);

	// The first attempt plus the two retried attempts
	expect(makeRequest).toHaveBeenCalledTimes(3);
});

test('maxRateLimitRetries does not consume the network and server error retries', async () => {
	let attempts = 0;
	const makeRequest = vitest.fn(async () => {
		attempts++;
		// Hit a 429 twice, then let the request through
		return attempts <= 2
			? new Response(null, { status: 429, headers: { 'retry-after': '0' } })
			: new Response(JSON.stringify({ test: true }), {
					status: 200,
					headers: { 'content-type': 'application/json' },
				});
	});
	const retryApi = new REST({
		hashSweepInterval: 0,
		handlerSweepInterval: 0,
		makeRequest,
		maxRateLimitRetries: 2,
		offset: 0,
		retries: 0,
	}).setToken('A-Very-Fake-Token');

	// `retries: 0` disables server error retries, so this only succeeds if 429 retries are counted separately
	expect(await retryApi.get('/mixed-429')).toStrictEqual({ test: true });
	expect(makeRequest).toHaveBeenCalledTimes(3);
});

test('maxRateLimitRetries of zero rejects on the first 429', async () => {
	const makeRequest = vitest.fn(async () => new Response(null, { status: 429, headers: { 'retry-after': '1' } }));
	const limitedApi = new REST({
		hashSweepInterval: 0,
		handlerSweepInterval: 0,
		makeRequest,
		maxRateLimitRetries: 0,
		offset: 0,
	}).setToken('A-Very-Fake-Token');

	await expect(limitedApi.get('/no-429-retries')).rejects.toMatchObject({
		retryAfter: 1_000,
		scope: 'user',
	});
	expect(makeRequest).toHaveBeenCalledTimes(1);
});

test('server error retries do not reset the 429 retry budget', async () => {
	// Alternate a 429 and a 500 so both retry counters advance, which would loop forever if one reset the other
	let attempts = 0;
	const makeRequest = vitest.fn(async () => {
		attempts++;
		return attempts % 2 === 1
			? new Response(null, { status: 429, headers: { 'retry-after': '0' } })
			: new Response(null, { status: 500 });
	});
	const alternatingApi = new REST({
		hashSweepInterval: 0,
		handlerSweepInterval: 0,
		// Leave enough server error retries for the 429 budget to be the counter that stops the loop
		retries: 10,
		makeRequest,
		maxRateLimitRetries: 2,
		offset: 0,
	}).setToken('A-Very-Fake-Token');

	await expect(alternatingApi.get('/alternating-errors')).rejects.toBeInstanceOf(RateLimitError);

	// Two retries after a 429, so the third 429 rejects: 429, 500, 429, 500, 429
	expect(makeRequest).toHaveBeenCalledTimes(5);
});

test('Handle global rate limits', async () => {
	mockPool
		.intercept({
			path: genPath('/triggerGlobal'),
			method: 'GET',
		})
		.reply(() => ({
			data: { global: true },
			statusCode: 200,
			responseOptions,
		}));

	mockPool
		.intercept({
			path: genPath('/regularRequest'),
			method: 'GET',
		})
		.reply(() => ({
			data: { test: true },
			statusCode: 200,
			responseOptions,
		}));

	expect(await api.get('/triggerGlobal')).toStrictEqual({ global: true });
	expect(await api.get('/regularRequest')).toStrictEqual({ test: true });
});

test('Handle temp server outage', async () => {
	mockPool
		.intercept({
			path: genPath('/temp'),
			method: 'GET',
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

	expect(await api.get('/temp')).toStrictEqual({ test: true });
});

test('perm server outage', async () => {
	mockPool
		.intercept({
			path: genPath('/outage'),
			method: 'GET',
		})
		.reply(500, '', responseOptions)
		.times(4);

	const promise = api.get('/outage');
	await expect(promise).rejects.toThrow();
	await expect(promise).rejects.toBeInstanceOf(HTTPError);
});

test('server responding too slow', async () => {
	const api2 = new REST({ timeout: 1 }).setToken('A-Very-Really-Real-Token');

	api2.setAgent(mockAgent);

	mockPool
		.intercept({
			path: genPath('/slow'),
			method: 'GET',
		})
		.reply(200, '')
		.delay(100)
		.times(10);

	const promise = api2.get('/slow');

	await expect(promise).rejects.toThrow('aborted');
}, 1_000);

test('Unauthorized', async () => {
	mockPool
		.intercept({
			path: genPath('/unauthorized'),
			method: 'GET',
		})
		.reply(401, { message: '401: Unauthorized', code: 0 }, responseOptions)
		.times(2);

	const setTokenSpy = vitest.spyOn(invalidAuthApi, 'setToken');

	// Ensure authless requests don't reset the token
	const promiseWithoutTokenClear = invalidAuthApi.get('/unauthorized', { auth: false });
	await expect(promiseWithoutTokenClear).rejects.toThrow('401: Unauthorized');
	await expect(promiseWithoutTokenClear).rejects.toBeInstanceOf(DiscordAPIError);
	expect(setTokenSpy).not.toHaveBeenCalled();

	// Ensure authed requests do reset the token
	const promise = invalidAuthApi.get('/unauthorized');
	await expect(promise).rejects.toThrow('401: Unauthorized');
	await expect(promise).rejects.toBeInstanceOf(DiscordAPIError);
	expect(setTokenSpy).toHaveBeenCalledTimes(1);
});

test('Bad Request', async () => {
	mockPool
		.intercept({
			path: genPath('/badRequest'),
			method: 'GET',
		})
		.reply(403, { message: 'Missing Permissions', code: 50_013 }, responseOptions);

	const promise = api.get('/badRequest');
	await expect(promise).rejects.toThrow('Missing Permissions');
	await expect(promise).rejects.toBeInstanceOf(DiscordAPIError);
});

test('malformedRequest', async () => {
	// This test doesn't really make sense because
	// there is no such thing as a 601 status code.
	// So, what exactly is a malformed request?
	mockPool
		.intercept({
			path: genPath('/malformedRequest'),
			method: 'GET',
		})
		.reply(() => ({
			statusCode: 405,
			data: '',
		}));

	await expect(api.get('/malformedRequest')).rejects.toBeInstanceOf(DiscordAPIError);
});

test('remove abort listeners after requests complete', async () => {
	mockPool
		.intercept({
			path: genPath('/abort-listener-cleanup'),
			method: 'GET',
		})
		.reply(200, { message: 'Hello World' }, responseOptions)
		.times(2);

	const controller = new AbortController();
	for (let index = 0; index < 2; index++) {
		await api.get('/abort-listener-cleanup', { signal: controller.signal });
		expect(getEventListeners(controller.signal, 'abort')).toHaveLength(0);
	}
});

test('abort active and queued requests', async () => {
	const {
		promise: activeResponse,
		resolve: releaseResponse,
		reject: rejectResponse,
	} = Promise.withResolvers<Response>();
	const makeRequest = vitest
		.fn<RESTOptions['makeRequest']>()
		.mockResolvedValueOnce(Response.json({ message: 'Hello World' }))
		.mockImplementation(async (_url, { signal }) => {
			signal!.addEventListener('abort', () => rejectResponse(signal!.reason), { once: true });
			return activeResponse;
		});
	const abortApi = new REST({ makeRequest, retries: 0 });
	const controller = new AbortController();
	const [completed, active, queued] = [
		abortApi.get('/abort', { auth: false, signal: controller.signal }),
		abortApi.get('/abort', { auth: false, signal: controller.signal }),
		abortApi.get('/abort', { auth: false, signal: controller.signal }),
	];
	// Observe rejections immediately, including when an assertion fails before aborting.
	const outcomes = Promise.allSettled([completed, active, queued]);

	try {
		await expect(completed).resolves.toStrictEqual({ message: 'Hello World' });
		await vitest.waitFor(() => {
			expect(makeRequest).toHaveBeenCalledTimes(2);
			// One listener forwards cancellation to the active request; the other cancels the queued request.
			expect(getEventListeners(controller.signal, 'abort')).toHaveLength(2);
		});
	} finally {
		controller.abort();
		releaseResponse(Response.json({ message: 'Hello World' }));
		await outcomes;
	}

	expect(await outcomes).toStrictEqual([
		{ status: 'fulfilled', value: { message: 'Hello World' } },
		{ status: 'rejected', reason: controller.signal.reason },
		{ status: 'rejected', reason: new Error('Request aborted manually') },
	]);
	expect(makeRequest).toHaveBeenCalledTimes(2);
});
