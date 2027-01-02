import { AsyncQueue } from '@sapphire/async-queue';
import type { RequestInit } from 'undici';
import type { IHandler } from '../interfaces/Handler.js';
import type { REST } from '../REST.js';
import { RESTEvents } from '../utils/constants.js';
import type { RateLimitData, ResponseLike, HandlerRequestData, RouteData } from '../utils/types.js';
import { hasSublimit, normalizeRateLimitOffset, onRateLimit, sleep } from '../utils/utils.js';
import { handleErrors, incrementInvalidCount, makeNetworkRequest } from './Shared.js';

const enum QueueType {
	Standard,
	Sublimit,
}

interface GlobalDelay {
	promise: Promise<void>;
	requests: number;
	cancel(): void;
}

const globalDelays = new WeakMap<REST, GlobalDelay>();

function isBucketLimited(remaining: number, reset: number) {
	return remaining <= 0 && Date.now() < reset;
}

/**
 * The structure used to handle sequential requests for a given bucket
 */
export class SequentialHandler implements IHandler {
	/**
	 * {@inheritDoc IHandler.id}
	 */
	public get id(): string {
		return `${this.hash}:${this.majorParameter}`;
	}

	// The destination for pending requests when another route already owns the bucket.
	private sharedBucketId: string | null = null;

	/**
	 * The time this rate limit bucket will reset
	 */
	private reset = -1;

	/**
	 * The remaining requests that can be made before we are rate limited
	 */
	private remaining = 1;

	/**
	 * The total number of requests that can be made before we are rate limited
	 */
	private limit = Number.POSITIVE_INFINITY;

	/**
	 * The interface used to sequence async requests sequentially
	 */
	#asyncQueue = new AsyncQueue();

	/**
	 * The interface used to sequence sublimited async requests sequentially
	 */
	#sublimitedQueue: AsyncQueue | null = null;

	/**
	 * A promise wrapper for when the sublimited queue is finished being processed or null when not being processed
	 */
	#sublimitPromise: { promise: Promise<void>; resolve(): void } | null = null;

	/**
	 * Whether the sublimit queue needs to be shifted in the finally block
	 */
	#shiftSublimit = false;

	/**
	 * @param manager - The request manager
	 * @param hash - The hash that this RequestHandler handles
	 * @param majorParameter - The major parameter for this handler
	 */
	public constructor(
		private readonly manager: REST,
		private hash: string,
		private readonly majorParameter: string,
	) {}

	/**
	 * {@inheritDoc IHandler.inactive}
	 */
	public get inactive(): boolean {
		return (
			this.#asyncQueue.remaining === 0 &&
			(this.#sublimitedQueue === null || this.#sublimitedQueue.remaining === 0) &&
			!this.limited
		);
	}

	/**
	 * If the rate limit bucket is currently limited by the global limit
	 */
	private get globalLimited(): boolean {
		return this.manager.globalRemaining <= 0 && Date.now() < this.manager.globalReset;
	}

	/**
	 * If the rate limit bucket is currently limited by its limit
	 */
	private get localLimited(): boolean {
		return isBucketLimited(this.remaining, this.reset);
	}

	/**
	 * If the rate limit bucket is currently limited
	 */
	private get limited(): boolean {
		return this.globalLimited || this.localLimited;
	}

	/**
	 * The time until queued requests can continue
	 */
	private getTimeToReset(routeId: RouteData): number {
		const offset = normalizeRateLimitOffset(this.manager.options.offset, routeId.bucketRoute);
		return this.reset + offset - Date.now();
	}

	private updateLimits(limit: number, remaining: number, reset: number) {
		// Another route can exhaust this bucket while our request is in flight.
		if (this.localLimited && (remaining > 0 || reset <= this.reset)) return;

		this.limit = limit;
		this.remaining = remaining;
		this.reset = reset;
	}

	private discoverBucket(hash: string) {
		const { handlers } = this.manager;
		const existing = handlers.get(`${hash}:${this.majorParameter}`);
		if (existing instanceof SequentialHandler) {
			this.sharedBucketId = existing.id;
			if (this.localLimited) existing.updateLimits(this.limit, this.remaining, this.reset);
		} else if (!existing && handlers.get(this.id) === this) {
			// Move the queue itself so it retains pending requests and the first response's limits.
			handlers.delete(this.id);
			this.hash = hash;
			this.sharedBucketId = null;
			handlers.set(this.id, this);
		}
	}

	/**
	 * Emits a debug message
	 *
	 * @param message - The message to debug
	 */
	private debug(message: string) {
		this.manager.emit(RESTEvents.Debug, `[REST ${this.id}] ${message}`);
	}

	/**
	 * Delay all requests for the specified amount of time, handling global rate limits
	 *
	 * @param time - The amount of time to delay all requests for
	 */
	private globalDelayFor(time: number): GlobalDelay {
		const existing = globalDelays.get(this.manager);
		if (existing) {
			existing.requests++;
			return existing;
		}

		let cancel!: () => void;
		const promise = new Promise<void>((resolve) => {
			const timeout = setTimeout(() => {
				this.manager.globalDelay = null;
				globalDelays.delete(this.manager);
				resolve();
			}, time);
			cancel = () => {
				clearTimeout(timeout);
				resolve();
			};
		});
		const delay = { promise, requests: 1, cancel };
		globalDelays.set(this.manager, delay);
		this.manager.globalDelay = promise;
		return delay;
	}

	/**
	 * {@inheritDoc IHandler.queueRequest}
	 */
	public async queueRequest(
		routeId: RouteData,
		url: string,
		options: RequestInit,
		requestData: HandlerRequestData,
	): Promise<ResponseLike> {
		let queue = this.#asyncQueue;
		let queueType = QueueType.Standard;
		// Separate sublimited requests when already sublimited
		if (this.#sublimitedQueue && hasSublimit(routeId.bucketRoute, requestData.body, options.method)) {
			queue = this.#sublimitedQueue!;
			queueType = QueueType.Sublimit;
		}

		// Wait for any previous requests to be completed before this one is run
		await queue.wait({ signal: requestData.signal });
		// This set handles retroactively sublimiting requests
		if (queueType === QueueType.Standard) {
			if (this.#sublimitedQueue && hasSublimit(routeId.bucketRoute, requestData.body, options.method)) {
				/**
				 * Remove the request from the standard queue, it should never be possible to get here while processing the
				 * sublimit queue so there is no need to worry about shifting the wrong request
				 */
				queue = this.#sublimitedQueue!;
				const wait = queue.wait();
				this.#asyncQueue.shift();
				await wait;
			} else if (this.#sublimitPromise) {
				// Stall requests while the sublimit queue gets processed
				await this.#sublimitPromise.promise;
			}
		}

		try {
			const shared = this.sharedBucketId && this.manager.handlers.get(this.sharedBucketId);
			if (shared) return await shared.queueRequest(routeId, url, options, requestData);

			// Make the request, and return the results
			return await this.runRequest(routeId, url, options, requestData);
		} finally {
			// Allow the next request to fire
			queue.shift();
			if (this.#shiftSublimit) {
				this.#shiftSublimit = false;
				this.#sublimitedQueue?.shift();
			}

			// If this request is the last request in a sublimit
			if (this.#sublimitedQueue?.remaining === 0) {
				this.#sublimitPromise?.resolve();
				this.#sublimitedQueue = null;
			}

			if (
				this.sharedBucketId &&
				this.#asyncQueue.remaining === 0 &&
				!this.#sublimitedQueue &&
				this.manager.handlers.get(this.id) === this
			) {
				this.manager.handlers.delete(this.id);
			}
		}
	}

	/**
	 * The method that actually makes the request to the api, and updates info about the bucket accordingly
	 *
	 * @param routeId - The generalized api route with literal ids for major parameters
	 * @param url - The fully resolved url to make the request to
	 * @param options - The fetch options needed to make the request
	 * @param requestData - Extra data from the user's request needed for errors and additional processing
	 * @param retries - The number of retries this request has already attempted (recursion)
	 */
	private async runRequest(
		routeId: RouteData,
		url: string,
		options: RequestInit,
		requestData: HandlerRequestData,
		retries = 0,
	): Promise<ResponseLike> {
		/*
		 * After calculations have been done, pre-emptively stop further requests
		 * Potentially loop until this task can run if e.g. the global rate limit is hit twice
		 */
		while (this.limited) {
			const isGlobal = this.globalLimited;
			let limit: number;
			let timeout: number;
			let globalDelay: GlobalDelay | undefined;

			if (isGlobal) {
				const offset = normalizeRateLimitOffset(this.manager.options.offset, routeId.bucketRoute);

				// Set RateLimitData based on the global limit
				limit = this.manager.options.globalRequestsPerSecond;
				timeout = this.manager.globalReset + offset - Date.now();
				// Share the global delay before evaluating asynchronous rate-limit policies.
				globalDelay = this.globalDelayFor(timeout);
			} else {
				// Set RateLimitData based on the route-specific limit
				limit = this.limit;
				timeout = this.getTimeToReset(routeId);
			}
			const reset = Date.now() + timeout;

			const rateLimitData: RateLimitData = {
				global: isGlobal,
				method: options.method ?? 'get',
				url,
				route: routeId.bucketRoute,
				majorParameter: this.majorParameter,
				hash: this.hash,
				limit,
				timeToReset: timeout,
				retryAfter: timeout,
				sublimitTimeout: 0,
				scope: 'user',
			};

			try {
				// Let library users know they have hit a rate limit
				this.manager.emit(RESTEvents.RateLimited, rateLimitData);
				// Determine whether a RateLimitError should be thrown
				await onRateLimit(this.manager, rateLimitData, requestData);

				// When not erroring, emit debug for what is happening
				if (isGlobal) {
					this.debug(`Global rate limit hit, blocking all requests for ${timeout}ms`);
				} else {
					this.debug(`Waiting ${timeout}ms for rate limit to pass`);
				}

				// Only create a route timer if the policy permits waiting, accounting for time spent in the policy.
				if (globalDelay) {
					await globalDelay.promise;
				} else {
					const remaining = reset - Date.now();
					if (remaining > 0) await sleep(remaining);
				}
			} finally {
				// A rejected request must not cancel a global delay still used by another request or policy.
				if (globalDelay && --globalDelay.requests === 0 && globalDelays.get(this.manager) === globalDelay) {
					globalDelay.cancel();
					globalDelays.delete(this.manager);
					this.manager.globalDelay = null;
				}
			}
		}

		// As the request goes out, update the global usage information
		if (!this.manager.globalReset || this.manager.globalReset <= Date.now()) {
			this.manager.globalReset = Date.now() + 1_000;
			this.manager.globalRemaining = this.manager.options.globalRequestsPerSecond;
		}

		this.manager.globalRemaining--;

		const method = options.method ?? 'get';

		const res = await makeNetworkRequest(this.manager, routeId, url, options, requestData, retries);

		// Retry requested
		if (res === null) {
			// eslint-disable-next-line no-param-reassign
			return this.runRequest(routeId, url, options, requestData, ++retries);
		}

		const status = res.status;
		let retryAfter = 0;

		const limit = res.headers.get('X-RateLimit-Limit');
		const remaining = res.headers.get('X-RateLimit-Remaining');
		const reset = res.headers.get('X-RateLimit-Reset-After');
		const hash = res.headers.get('X-RateLimit-Bucket');
		const retry = res.headers.get('Retry-After');
		const scope = (res.headers.get('X-RateLimit-Scope') ?? 'user') as RateLimitData['scope'];

		const offset = normalizeRateLimitOffset(this.manager.options.offset, routeId.bucketRoute);

		const responseRemaining = remaining ? Number(remaining) : 1;
		const responseReset = reset ? Number(reset) * 1_000 + Date.now() + offset : Date.now();
		this.updateLimits(limit ? Number(limit) : Number.POSITIVE_INFINITY, responseRemaining, responseReset);

		// Amount of time in milliseconds until we should retry if rate limited (globally or otherwise)
		if (retry) retryAfter = Number(retry) * 1_000 + offset;

		// Rate limits are tracked per token, but Discord reports the same bucket hash for every token on a given route,
		// so requests made with a custom token need the token in their hash to avoid sharing a handler
		const authPartition = typeof requestData.auth === 'string' ? `:${requestData.auth}` : '';
		const partitionedHash = hash && `${hash}${authPartition}`;
		const routeKey = `${method}:${routeId.bucketRoute}${authPartition}`;

		// Handle buckets via the hash header retroactively
		if (partitionedHash && partitionedHash !== this.hash) {
			// Let library users know when rate limit buckets have been updated
			this.debug(
				['Received bucket hash update', `  Old Hash  : ${this.hash}`, `  New Hash  : ${partitionedHash}`].join('\n'),
			);
			// Only move provisional queues. An established bucket may still serve other routes.
			if (this.hash === `Global(${routeKey})`) this.discoverBucket(partitionedHash);
			this.manager.hashes.set(routeKey, {
				value: partitionedHash,
				lastAccess: Date.now(),
			});
		} else if (partitionedHash) {
			// Handle the case where hash value doesn't change
			// Fetch the hash data from the manager
			const hashData = this.manager.hashes.get(routeKey);

			// When fetched, update the last access of the hash
			if (hashData) {
				hashData.lastAccess = Date.now();
			}
		}

		// Handle retryAfter, which means we have actually hit a rate limit
		let sublimitTimeout: number | null = null;
		if (retryAfter > 0) {
			if (res.headers.has('X-RateLimit-Global')) {
				this.manager.globalRemaining = 0;
				this.manager.globalReset = Date.now() + retryAfter;
			} else if (!isBucketLimited(responseRemaining, responseReset)) {
				// Another route may have exhausted the shared bucket while this request hit its own sublimit.
				sublimitTimeout = retryAfter;
			}
		}

		// Count the invalid requests
		if (status === 401 || status === 403 || status === 429) {
			incrementInvalidCount(this.manager);
		}

		if (res.ok) {
			return res;
		} else if (status === 429) {
			// A rate limit was hit - this may happen if the route isn't associated with an official bucket hash yet, or when first globally rate limited
			const isGlobal = this.globalLimited;
			let limit: number;
			let timeout: number;

			if (isGlobal) {
				const offset = normalizeRateLimitOffset(this.manager.options.offset, routeId.bucketRoute);

				// Set RateLimitData based on the global limit
				limit = this.manager.options.globalRequestsPerSecond;
				timeout = this.manager.globalReset + offset - Date.now();
			} else {
				// Set RateLimitData based on the route-specific limit
				limit = this.limit;
				timeout = this.getTimeToReset(routeId);
			}

			await onRateLimit(
				this.manager,
				{
					global: isGlobal,
					method,
					url,
					route: routeId.bucketRoute,
					majorParameter: this.majorParameter,
					hash: this.hash,
					limit,
					timeToReset: timeout,
					retryAfter,
					sublimitTimeout: sublimitTimeout ?? 0,
					scope,
				},
				requestData,
			);

			this.debug(
				[
					'Encountered unexpected 429 rate limit',
					`  Global         : ${isGlobal.toString()}`,
					`  Method         : ${method}`,
					`  URL            : ${url}`,
					`  Bucket         : ${routeId.bucketRoute}`,
					`  Major parameter: ${routeId.majorParameter}`,
					`  Hash           : ${this.hash}`,
					`  Limit          : ${limit}`,
					`  Retry After    : ${retryAfter}ms`,
					`  Sublimit       : ${sublimitTimeout ? `${sublimitTimeout}ms` : 'None'}`,
					`  Scope          : ${scope}`,
				].join('\n'),
			);

			// If caused by a sublimit, wait it out here so other requests on the route can be handled
			if (sublimitTimeout) {
				// Normally the sublimit queue will not exist, however, if a sublimit is hit while in the sublimit queue, it will
				const firstSublimit = !this.#sublimitedQueue;
				if (firstSublimit) {
					this.#sublimitedQueue = new AsyncQueue();
					void this.#sublimitedQueue.wait();
					this.#asyncQueue.shift();
				}

				this.#sublimitPromise?.resolve();
				this.#sublimitPromise = null;
				await sleep(sublimitTimeout);
				let resolve: () => void;
				// eslint-disable-next-line promise/param-names, no-promise-executor-return
				const promise = new Promise<void>((res) => (resolve = res));
				this.#sublimitPromise = { promise, resolve: resolve! };
				if (firstSublimit) {
					// Re-queue this request so it can be shifted by the finally
					await this.#asyncQueue.wait();
					this.#shiftSublimit = true;
				}
			}

			// Since this is not a server side issue, the next request should pass, so we don't bump the retries counter
			return this.runRequest(routeId, url, options, requestData, retries);
		} else {
			const handled = await handleErrors(this.manager, res, method, url, requestData, retries, routeId);
			if (handled === null) {
				// eslint-disable-next-line no-param-reassign
				return this.runRequest(routeId, url, options, requestData, ++retries);
			}

			return handled;
		}
	}
}
