import { Response } from 'undici';
import { afterEach, beforeEach, expect, test, vitest } from 'vitest';
import { RateLimitError, REST, RESTEvents } from '../src/index.js';
import { incrementInvalidCount } from '../src/lib/handlers/Shared.js';

beforeEach(() => {
	vitest.useFakeTimers();
});

afterEach(() => {
	vitest.restoreAllMocks();
	vitest.useRealTimers();
});

test('the global allowance is replenished at exactly the reset timestamp', async () => {
	const makeRequest = vitest.fn(async () => new Response(null, { status: 204 }));
	const api = new REST({
		hashSweepInterval: 0,
		handlerSweepInterval: 0,
		offset: 0,
		globalRequestsPerSecond: 2,
		makeRequest,
	}).setToken('A-Very-Fake-Token');
	await api.get('/global');
	await api.get('/global');
	expect(api.globalRemaining).toBe(0);

	const reset = api.globalReset;
	vitest.setSystemTime(reset);
	await api.get('/global', { rejectOnRateLimit: true });

	expect(api.globalReset).toBe(reset + 1_000);
	expect(api.globalRemaining).toBe(1);
	await api.get('/another', { rejectOnRateLimit: true });
	expect(api.globalReset).toBe(reset + 1_000);
	expect(api.globalRemaining).toBe(0);

	await expect(api.get('/global', { rejectOnRateLimit: true })).rejects.toMatchObject({
		global: true,
		limit: 2,
		retryAfter: 1_000,
	});
	expect(api.globalRemaining).toBe(0);
	expect(makeRequest).toHaveBeenCalledTimes(4);
	expect(vitest.getTimerCount()).toBe(0);
});

test('the invalid request count resets at exactly the expiration timestamp', () => {
	const api = new REST({ hashSweepInterval: 0, handlerSweepInterval: 0, invalidRequestWarningInterval: 1 });
	const warning = vitest.fn();
	api.on(RESTEvents.InvalidRequestWarning, warning);
	const start = Date.now();
	const duration = 1_000 * 60 * 10;

	incrementInvalidCount(api);
	expect(warning).toHaveBeenLastCalledWith({ count: 1, remainingTime: duration });
	vitest.setSystemTime(start + duration - 1);
	incrementInvalidCount(api);
	expect(warning).toHaveBeenLastCalledWith({ count: 2, remainingTime: 1 });
	vitest.setSystemTime(start + duration);
	incrementInvalidCount(api);
	expect(warning).toHaveBeenLastCalledWith({ count: 1, remainingTime: duration });
	incrementInvalidCount(api);
	expect(warning).toHaveBeenLastCalledWith({ count: 2, remainingTime: duration });
});

test('rejecting a global rate limit cancels its unused shared timer', async () => {
	const makeRequest = vitest.fn();
	const api = new REST({ hashSweepInterval: 0, handlerSweepInterval: 0, offset: 0, makeRequest }).setToken(
		'A-Very-Fake-Token',
	);
	api.globalRemaining = 0;
	api.globalReset = Date.now() + 1_000;

	await expect(
		api.get('/global', {
			rejectOnRateLimit: () => {
				expect(api.globalDelay).not.toBeNull();
				expect(vitest.getTimerCount()).toBe(1);
				return true;
			},
		}),
	).rejects.toBeInstanceOf(RateLimitError);

	expect(makeRequest).not.toHaveBeenCalled();
	expect(api.globalDelay).toBeNull();
	expect(vitest.getTimerCount()).toBe(0);
});

test('rejecting a route rate limit does not create a timer', async () => {
	const makeRequest = vitest.fn(
		async () =>
			new Response(null, {
				status: 204,
				headers: {
					'x-ratelimit-limit': '1',
					'x-ratelimit-remaining': '0',
					'x-ratelimit-reset-after': '1',
				},
			}),
	);
	const api = new REST({ hashSweepInterval: 0, handlerSweepInterval: 0, offset: 0, makeRequest }).setToken(
		'A-Very-Fake-Token',
	);
	await api.get('/local');
	expect(vitest.getTimerCount()).toBe(0);

	await expect(api.get('/local', { rejectOnRateLimit: true })).rejects.toBeInstanceOf(RateLimitError);

	expect(makeRequest).toHaveBeenCalledTimes(1);
	expect(vitest.getTimerCount()).toBe(0);
});

function bucketResponse(remaining = 0) {
	return new Response(null, {
		status: 204,
		headers: {
			'x-ratelimit-bucket': 'shared',
			'x-ratelimit-limit': '2',
			'x-ratelimit-remaining': String(remaining),
			'x-ratelimit-reset-after': '1',
		},
	});
}

function createBucketApi(remaining = 0) {
	const makeRequest = vitest.fn(async () => bucketResponse(remaining));
	const api = new REST({ hashSweepInterval: 0, handlerSweepInterval: 0, offset: 0, makeRequest }).setToken(
		'A-Very-Fake-Token',
	);
	return { api, makeRequest };
}

test('bucket discovery keeps requests queued before and after the first response in order', async () => {
	const { api, makeRequest } = createBucketApi();
	const route = '/guilds/100000000000000001/channels';
	const first = api.get(route);
	const queued = api.get(route, { query: new URLSearchParams({ order: 'second' }) });
	await first;
	const later = api.get(route, { query: new URLSearchParams({ order: 'third' }) });

	await vitest.advanceTimersByTimeAsync(999);
	expect(makeRequest).toHaveBeenCalledOnce();
	await vitest.advanceTimersByTimeAsync(1);
	await queued;
	expect(makeRequest).toHaveBeenCalledTimes(2);
	expect(makeRequest).toHaveBeenLastCalledWith(expect.stringContaining('order=second'), expect.anything());
	await vitest.advanceTimersByTimeAsync(1_000);
	await later;
	expect(makeRequest).toHaveBeenCalledTimes(3);
	expect(makeRequest).toHaveBeenLastCalledWith(expect.stringContaining('order=third'), expect.anything());
});

test('learning a bucket for one guild keeps the pending queue for another guild', async () => {
	const { api, makeRequest } = createBucketApi();
	const pending = Promise.withResolvers<Response>();
	makeRequest.mockReturnValueOnce(pending.promise);
	const first = '/guilds/100000000000000001/channels';
	const second = '/guilds/100000000000000002/channels';
	const loading = api.get(first);
	await api.get(second);
	const next = expect(api.get(first, { rejectOnRateLimit: true })).rejects.toMatchObject({
		hash: 'shared',
		majorParameter: '100000000000000001',
		retryAfter: 1_000,
	});
	pending.resolve(bucketResponse());
	await loading;
	await next;
	expect(makeRequest).toHaveBeenCalledTimes(2);
});

test('discovering an existing bucket respects the exhausted limit across routes', async () => {
	const { api, makeRequest } = createBucketApi();
	makeRequest.mockResolvedValueOnce(bucketResponse(1));
	await api.get('/first');
	await api.get('/second');

	await expect(api.get('/first', { rejectOnRateLimit: true })).rejects.toBeInstanceOf(RateLimitError);
	await expect(api.get('/second', { rejectOnRateLimit: true })).rejects.toBeInstanceOf(RateLimitError);
	expect(makeRequest).toHaveBeenCalledTimes(2);
});

test('a late response cannot reopen a bucket exhausted by another route', async () => {
	const { api, makeRequest } = createBucketApi();
	const pending = Promise.withResolvers<Response>();
	makeRequest.mockResolvedValueOnce(bucketResponse(1)).mockReturnValueOnce(pending.promise);
	await api.get('/first');
	const inFlight = api.get('/first');
	await api.get('/second');
	pending.resolve(bucketResponse(1));
	await inFlight;

	await expect(api.get('/first', { rejectOnRateLimit: true })).rejects.toBeInstanceOf(RateLimitError);
	expect(makeRequest).toHaveBeenCalledTimes(3);
});

test('a late 429 retains both the shared bucket limit and its own sublimit', async () => {
	const { api, makeRequest } = createBucketApi();
	const route = '/channels/100000000000000001';
	const pending = Promise.withResolvers<Response>();
	const policy = vitest.fn(() => false);
	makeRequest.mockResolvedValueOnce(bucketResponse(1)).mockReturnValueOnce(pending.promise);
	await api.patch(route, { body: { name: 'first' } });
	const edit = api.patch(route, { body: { name: 'second' }, rejectOnRateLimit: policy });
	await api.get(route);

	const headers = bucketResponse(1).headers;
	headers.set('retry-after', '10');
	pending.resolve(new Response(null, { status: 429, headers }));
	await vitest.advanceTimersByTimeAsync(0);
	expect(policy).toHaveBeenCalledWith(expect.objectContaining({ retryAfter: 10_000, sublimitTimeout: 10_000 }));

	// Only the name change is sublimited. Other edits must still respect the shared bucket.
	const other = api.patch(route, { body: { nsfw: true } });
	await vitest.advanceTimersByTimeAsync(999);
	expect(makeRequest).toHaveBeenCalledTimes(3);
	await vitest.advanceTimersByTimeAsync(1);
	await other;
	await vitest.advanceTimersByTimeAsync(8_999);
	expect(makeRequest).toHaveBeenCalledTimes(4);
	await vitest.advanceTimersByTimeAsync(1);
	await edit;
	expect(makeRequest).toHaveBeenCalledTimes(5);
});

test('new requests cannot overtake queued requests when two routes share a bucket', async () => {
	const { api, makeRequest } = createBucketApi(1);
	const pending = Promise.withResolvers<Response>();
	await api.get('/first');
	makeRequest.mockResolvedValueOnce(bucketResponse(1)).mockReturnValueOnce(pending.promise);
	const discovery = api.get('/second');
	const waiting = api.get('/second');
	const queued = api.get('/second', { query: new URLSearchParams({ order: 'queued' }) });
	await discovery;
	const later = api.get('/second', { query: new URLSearchParams({ order: 'later' }) });
	await vitest.advanceTimersByTimeAsync(0);
	expect(makeRequest).toHaveBeenCalledTimes(3);
	pending.resolve(bucketResponse(1));
	await Promise.all([waiting, queued, later]);

	expect(makeRequest).toHaveBeenNthCalledWith(4, expect.stringContaining('order=queued'), expect.anything());
	expect(makeRequest).toHaveBeenLastCalledWith(expect.stringContaining('order=later'), expect.anything());
	expect(api.handlers.size).toBe(1);
});

test('requests stay in order when a forwarding handler is removed during request resolution', async () => {
	const { api, makeRequest } = createBucketApi(1);
	await api.get('/first');

	const requests: Promise<unknown>[] = [];
	const remove = api.handlers.delete.bind(api.handlers);
	// Start requests on either side of cleanup, before either can finish resolving.
	vitest.spyOn(api.handlers, 'delete').mockImplementationOnce((key) => {
		requests.push(api.get('/second', { query: new URLSearchParams({ order: 'earlier' }) }));
		const deleted = remove(key);
		requests.push(api.get('/second', { query: new URLSearchParams({ order: 'later' }) }));
		return deleted;
	});

	await api.get('/second');
	await Promise.all(requests);
	expect(makeRequest).toHaveBeenNthCalledWith(3, expect.stringContaining('order=earlier'), expect.anything());
	expect(makeRequest).toHaveBeenNthCalledWith(4, expect.stringContaining('order=later'), expect.anything());
});

test.each([
	['global', 600],
	['route', 600],
	['global', 1_200],
	['route', 1_200],
] as const)(
	'an asynchronous %s policy taking %ims does not extend the rate limit delay',
	async (scope, policyDelay) => {
		const makeRequest = vitest.fn(
			async () =>
				new Response(null, {
					status: 204,
					headers: {
						'x-ratelimit-limit': '1',
						'x-ratelimit-remaining': '0',
						'x-ratelimit-reset-after': '1',
					},
				}),
		);
		const api = new REST({ hashSweepInterval: 0, handlerSweepInterval: 0, offset: 0, makeRequest }).setToken(
			'A-Very-Fake-Token',
		);
		if (scope === 'global') {
			api.globalRemaining = 0;
			api.globalReset = Date.now() + 1_000;
		} else {
			await api.get('/async-policy');
		}
		const initialRequests = makeRequest.mock.calls.length;
		const policy = vitest.fn(async () => {
			await new Promise<void>((resolve) => {
				setTimeout(resolve, policyDelay);
			});
			return false;
		});
		const request = api.get('/async-policy', { rejectOnRateLimit: policy });

		await vitest.advanceTimersByTimeAsync(Math.max(1_000, policyDelay) - 1);
		expect(makeRequest).toHaveBeenCalledTimes(initialRequests);
		await vitest.advanceTimersByTimeAsync(1);
		await request;

		expect(policy).toHaveBeenCalledTimes(1);
		expect(makeRequest).toHaveBeenCalledTimes(initialRequests + 1);
		expect(vitest.getTimerCount()).toBe(0);
	},
);

test('a rejected request preserves the global delay shared by waiting requests', async () => {
	const makeRequest = vitest.fn(async () => new Response(null, { status: 204 }));
	const api = new REST({ hashSweepInterval: 0, handlerSweepInterval: 0, offset: 0, makeRequest }).setToken(
		'A-Very-Fake-Token',
	);
	api.globalRemaining = 0;
	api.globalReset = Date.now() + 1_000;
	const first = api.get('/first');
	await vitest.advanceTimersByTimeAsync(0);
	const globalDelay = api.globalDelay;
	expect(globalDelay).not.toBeNull();
	expect(vitest.getTimerCount()).toBe(1);

	await expect(api.get('/rejected', { rejectOnRateLimit: true })).rejects.toBeInstanceOf(RateLimitError);
	const second = api.get('/second');
	await vitest.advanceTimersByTimeAsync(0);

	expect(api.globalDelay).toBe(globalDelay);
	expect(vitest.getTimerCount()).toBe(1);
	await vitest.advanceTimersByTimeAsync(1_000);
	await Promise.all([first, second]);

	expect(makeRequest).toHaveBeenCalledTimes(2);
	expect(api.globalDelay).toBeNull();
	expect(vitest.getTimerCount()).toBe(0);
});

test('a rejected request does not prevent subsequent requests from sharing the global delay', async () => {
	const makeRequest = vitest.fn(async () => new Response(null, { status: 204 }));
	const api = new REST({ hashSweepInterval: 0, handlerSweepInterval: 0, offset: 0, makeRequest }).setToken(
		'A-Very-Fake-Token',
	);
	api.globalRemaining = 0;
	api.globalReset = Date.now() + 1_000;

	await expect(api.get('/rejected', { rejectOnRateLimit: true })).rejects.toBeInstanceOf(RateLimitError);
	expect(api.globalDelay).toBeNull();
	expect(vitest.getTimerCount()).toBe(0);

	const first = api.get('/first');
	const second = api.get('/second');
	await vitest.advanceTimersByTimeAsync(0);
	const globalDelay = api.globalDelay;
	expect(globalDelay).not.toBeNull();
	await vitest.advanceTimersByTimeAsync(999);

	expect(makeRequest).not.toHaveBeenCalled();
	expect(api.globalDelay).toBe(globalDelay);
	expect(vitest.getTimerCount()).toBe(1);
	await vitest.advanceTimersByTimeAsync(1);
	await Promise.all([first, second]);

	expect(makeRequest).toHaveBeenCalledTimes(2);
	expect(api.globalDelay).toBeNull();
	expect(vitest.getTimerCount()).toBe(0);
});

test.each(['global', 'route'] as const)('waiting for a %s rate limit keeps its timer referenced', async (scope) => {
	const setTimeout = vitest.spyOn(globalThis, 'setTimeout');
	const makeRequest = vitest.fn(
		async () =>
			new Response(null, {
				status: 204,
				headers: {
					'x-ratelimit-limit': '1',
					'x-ratelimit-remaining': '0',
					'x-ratelimit-reset-after': '1',
				},
			}),
	);
	const api = new REST({ hashSweepInterval: 0, handlerSweepInterval: 0, offset: 0, makeRequest }).setToken(
		'A-Very-Fake-Token',
	);
	if (scope === 'global') {
		api.globalRemaining = 0;
		api.globalReset = Date.now() + 1_000;
	} else {
		await api.get('/waiting');
	}
	const initialRequests = makeRequest.mock.calls.length;
	setTimeout.mockClear();
	const request = api.get('/waiting');
	await vitest.advanceTimersByTimeAsync(0);

	expect(makeRequest).toHaveBeenCalledTimes(initialRequests);
	expect(vitest.getTimerCount()).toBe(1);
	expect(setTimeout.mock.results[0]?.value.hasRef()).toBe(true);
	await vitest.advanceTimersByTimeAsync(1_000);
	await request;
	expect(makeRequest).toHaveBeenCalledTimes(initialRequests + 1);
	expect(vitest.getTimerCount()).toBe(0);
});

test.each([true, false])(
	'an asynchronous rejection preserves another policy that rejects: %s',
	async (rejectSecond) => {
		const makeRequest = vitest.fn(async () => new Response(null, { status: 204 }));
		const api = new REST({ hashSweepInterval: 0, handlerSweepInterval: 0, offset: 0, makeRequest }).setToken(
			'A-Very-Fake-Token',
		);
		api.globalRemaining = 0;
		api.globalReset = Date.now() + 1_000;
		const firstPolicy = Promise.withResolvers<boolean>();
		const secondPolicy = Promise.withResolvers<boolean>();
		const first = expect(api.get('/first', { rejectOnRateLimit: () => firstPolicy.promise })).rejects.toBeInstanceOf(
			RateLimitError,
		);
		const secondRequest = api.get('/second', { rejectOnRateLimit: () => secondPolicy.promise });
		const second = rejectSecond ? expect(secondRequest).rejects.toBeInstanceOf(RateLimitError) : secondRequest;
		await vitest.advanceTimersByTimeAsync(0);
		const globalDelay = api.globalDelay;

		firstPolicy.resolve(true);
		await first;
		expect(api.globalDelay).toBe(globalDelay);
		expect(vitest.getTimerCount()).toBe(1);
		expect(makeRequest).not.toHaveBeenCalled();
		secondPolicy.resolve(rejectSecond);
		if (!rejectSecond) await vitest.advanceTimersByTimeAsync(1_000);
		await second;
		expect(makeRequest).toHaveBeenCalledTimes(rejectSecond ? 0 : 1);
		expect(api.globalDelay).toBeNull();
		expect(vitest.getTimerCount()).toBe(0);
	},
);

test('a rejection after an expired global delay does not cancel a newer delay', async () => {
	const makeRequest = vitest.fn(async () => new Response(null, { status: 204 }));
	const api = new REST({ hashSweepInterval: 0, handlerSweepInterval: 0, offset: 0, makeRequest }).setToken(
		'A-Very-Fake-Token',
	);
	api.globalRemaining = 0;
	api.globalReset = Date.now() + 1_000;
	const policy = Promise.withResolvers<boolean>();
	const rejected = expect(api.get('/rejected', { rejectOnRateLimit: () => policy.promise })).rejects.toBeInstanceOf(
		RateLimitError,
	);
	await vitest.advanceTimersByTimeAsync(1_000);
	api.globalReset = Date.now() + 1_000;
	const request = api.get('/waiting');
	await vitest.advanceTimersByTimeAsync(0);
	const globalDelay = api.globalDelay;

	policy.resolve(true);
	await rejected;
	expect(api.globalDelay).toBe(globalDelay);
	expect(vitest.getTimerCount()).toBe(1);
	expect(makeRequest).not.toHaveBeenCalled();
	await vitest.advanceTimersByTimeAsync(1_000);
	await request;
	expect(makeRequest).toHaveBeenCalledOnce();
	expect(api.globalDelay).toBeNull();
});

test('a failing global rate-limit policy cancels its unused timer', async () => {
	const makeRequest = vitest.fn();
	const api = new REST({ hashSweepInterval: 0, handlerSweepInterval: 0, offset: 0, makeRequest }).setToken(
		'A-Very-Fake-Token',
	);
	api.globalRemaining = 0;
	api.globalReset = Date.now() + 1_000;
	const error = new Error('Policy failed');
	await expect(
		api.get('/failed-policy', {
			rejectOnRateLimit: async () => {
				throw error;
			},
		}),
	).rejects.toBe(error);

	expect(makeRequest).not.toHaveBeenCalled();
	expect(api.globalDelay).toBeNull();
	expect(vitest.getTimerCount()).toBe(0);
});

test('canceling a global delay supports numeric timer handles', async () => {
	const setTimeout = globalThis.setTimeout;
	vitest
		.spyOn(globalThis, 'setTimeout')
		.mockImplementation(
			(callback, delay) => Number(setTimeout(callback, delay)) as unknown as ReturnType<typeof setTimeout>,
		);
	const makeRequest = vitest.fn();
	const api = new REST({ hashSweepInterval: 0, handlerSweepInterval: 0, offset: 0, makeRequest }).setToken(
		'A-Very-Fake-Token',
	);
	api.globalRemaining = 0;
	api.globalReset = Date.now() + 1_000;

	await expect(api.get('/rejected', { rejectOnRateLimit: true })).rejects.toBeInstanceOf(RateLimitError);

	expect(makeRequest).not.toHaveBeenCalled();
	expect(api.globalDelay).toBeNull();
	expect(vitest.getTimerCount()).toBe(0);
});

test('canceling a global delay does not affect another REST instance', async () => {
	const makeRequest = vitest.fn(async () => new Response(null, { status: 204 }));
	const options = { hashSweepInterval: 0, handlerSweepInterval: 0, offset: 0, makeRequest };
	const waitingAPI = new REST(options).setToken('A-Very-Fake-Token');
	const rejectingAPI = new REST(options).setToken('Another-Very-Fake-Token');
	for (const api of [waitingAPI, rejectingAPI]) {
		api.globalRemaining = 0;
		api.globalReset = Date.now() + 1_000;
	}
	const request = waitingAPI.get('/waiting');
	await vitest.advanceTimersByTimeAsync(0);
	const globalDelay = waitingAPI.globalDelay;

	await expect(rejectingAPI.get('/rejected', { rejectOnRateLimit: true })).rejects.toBeInstanceOf(RateLimitError);

	expect(waitingAPI.globalDelay).toBe(globalDelay);
	expect(rejectingAPI.globalDelay).toBeNull();
	expect(vitest.getTimerCount()).toBe(1);
	expect(makeRequest).not.toHaveBeenCalled();
	await vitest.advanceTimersByTimeAsync(1_000);
	await request;
	expect(makeRequest).toHaveBeenCalledOnce();
	expect(waitingAPI.globalDelay).toBeNull();
	expect(vitest.getTimerCount()).toBe(0);
});
