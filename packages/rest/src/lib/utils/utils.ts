import type { Buffer } from 'node:buffer';
import type { RESTPatchAPIChannelJSONBody, Snowflake } from 'discord-api-types/v10';
import { RateLimitError } from '../errors/RateLimitError.js';
import type { REST } from '../REST.js';
import { RequestMethod } from './types.js';
import type {
	GetRateLimitOffsetFunction,
	GetRetryBackoffFunction,
	GetTimeoutFunction,
	HandlerRequestData,
	RateLimitData,
	ResponseLike,
} from './types.js';

function serializeSearchParam(value: unknown): string | null {
	switch (typeof value) {
		case 'string':
			return value;
		case 'number':
		case 'bigint':
		case 'boolean':
			return value.toString();
		case 'object':
			if (value === null) return null;
			if (value instanceof Date) {
				return Number.isNaN(value.getTime()) ? null : value.toISOString();
			}

			if (typeof value.toString === 'function' && value.toString !== Object.prototype.toString) return value.toString();
			return null;
		default:
			return null;
	}
}

/**
 * Options for serializing URL search parameters.
 */
export interface MakeURLSearchParamsOptions {
	/**
	 * How array values should be serialized.
	 *
	 * @defaultValue `'repeat'`
	 * @see {@link https://docs.discord.com/developers/reference#array-query-strings}
	 */
	arrayFormat?: 'comma' | 'repeat';
}

/**
 * Creates and populates an URLSearchParams instance from an object, stripping
 * out null and undefined values, while also coercing non-strings to strings.
 *
 * @param parameters - The parameters to use
 * @param options - The options for serializing URL search parameters
 * @returns A populated URLSearchParams instance
 */
export function makeURLSearchParams<ParametersType extends object>(
	parameters?: Readonly<ParametersType>,
	options: MakeURLSearchParamsOptions = {},
) {
	const params = new URLSearchParams();
	if (!parameters) return params;
	const { arrayFormat = 'repeat' } = options;

	for (const [key, value] of Object.entries(parameters)) {
		if (Array.isArray(value)) {
			const commaSeparatedElements: string[] | null = arrayFormat === 'comma' ? [] : null;

			for (const element of value) {
				const serialized = serializeSearchParam(element);

				if (serialized === null) {
					continue;
				}

				if (commaSeparatedElements) {
					commaSeparatedElements.push(serialized);
				} else {
					params.append(key, serialized);
				}
			}

			if (commaSeparatedElements?.length) {
				params.append(key, commaSeparatedElements.join(','));
			}

			continue;
		}

		const serialized = serializeSearchParam(value);
		if (serialized !== null) params.append(key, serialized);
	}

	return params;
}

/**
 * Converts the response to usable data
 *
 * @param res - The fetch response
 */
export async function parseResponse(res: ResponseLike): Promise<unknown> {
	if (res.headers.get('Content-Type')?.startsWith('application/json')) {
		return res.json();
	}

	return res.arrayBuffer();
}

/**
 * Check whether a request falls under a sublimit
 *
 * @param bucketRoute - The buckets route identifier
 * @param body - The options provided as JSON data
 * @param method - The HTTP method that will be used to make the request
 * @returns Whether the request falls under a sublimit
 */
export function hasSublimit(bucketRoute: string, body?: unknown, method?: string): boolean {
	// TODO: Update for new sublimits
	// Currently known sublimits:
	// Editing channel `name` or `topic`
	if (bucketRoute === '/channels/:id') {
		if (typeof body !== 'object' || body === null) return false;
		// This should never be a POST body, but just in case
		if (method !== RequestMethod.Patch) return false;
		const castedBody = body as RESTPatchAPIChannelJSONBody;
		return ['name', 'topic'].some((key) => Reflect.has(castedBody, key));
	}

	// If we are checking if a request has a sublimit on a route not checked above, sublimit all requests to avoid a flood of 429s
	return true;
}

/**
 * Check whether an error indicates that a retry can be attempted
 *
 * @param error - The error thrown by the network request
 * @returns Whether the error indicates a retry should be attempted
 */
export function shouldRetry(error: Error | NodeJS.ErrnoException) {
	// Retry for possible timed out requests
	if (error.name === 'AbortError') return true;
	// Downlevel ECONNRESET to retry as it may be recoverable
	return ('code' in error && error.code === 'ECONNRESET') || error.message.includes('ECONNRESET');
}

/**
 * Determines whether the request should be queued or whether a RateLimitError should be thrown
 *
 * @internal
 */
export async function onRateLimit(manager: REST, rateLimitData: RateLimitData, requestData: HandlerRequestData) {
	// Explicit false opts out of `REST` level `rejectOnRateLimit`, only `undefined` falls back.
	const policy = requestData.rejectOnRateLimit ?? manager.options.rejectOnRateLimit;

	if (!policy) return;

	if (policy === true || (await policy(rateLimitData))) {
		throw new RateLimitError(rateLimitData);
	}
}

/**
 * Calculates the default avatar index for a given user id.
 *
 * @param userId - The user id to calculate the default avatar index for
 */
export function calculateUserDefaultAvatarIndex(userId: Snowflake) {
	return Number(BigInt(userId) >> 22n) % 6;
}

/**
 * Sleeps for a given amount of time.
 *
 * @param ms - The amount of time (in milliseconds) to sleep for
 * @param signal - The signal that rejects the sleep early when aborted
 */
export async function sleep(ms: number, signal?: AbortSignal): Promise<void> {
	return new Promise<void>((resolve, reject) => {
		let onAbort: (() => void) | undefined;
		const timeout = setTimeout(() => {
			if (onAbort) signal!.removeEventListener('abort', onAbort);
			resolve();
		}, ms);

		if (signal) {
			onAbort = () => {
				clearTimeout(timeout);
				reject(new DOMException('This operation was aborted', 'AbortError'));
			};

			if (signal.aborted) onAbort();
			else signal.addEventListener('abort', onAbort, { once: true });
		}
	});
}

/**
 * Verifies that a value is a buffer-like object.
 *
 * @param value - The value to check
 */
export function isBufferLike(value: unknown): value is ArrayBuffer | Buffer | Uint8Array | Uint8ClampedArray {
	return value instanceof ArrayBuffer || value instanceof Uint8Array || value instanceof Uint8ClampedArray;
}

/**
 * Normalizes the offset for rate limits. Applies a Math.max(0, N) to prevent negative offsets,
 * also deals with callbacks.
 *
 * @internal
 */
export function normalizeRateLimitOffset(offset: GetRateLimitOffsetFunction | number, route: string): number {
	if (typeof offset === 'number') {
		return Math.max(0, offset);
	}

	const result = offset(route);
	return Math.max(0, result);
}

/**
 * Normalizes the retry backoff used to add delay to retrying 5xx and aborted requests.
 * Applies a Math.max(0, N) to prevent negative backoffs, also deals with callbacks.
 *
 * @internal
 */
export function normalizeRetryBackoff(
	retryBackoff: GetRetryBackoffFunction | number,
	route: string,
	statusCode: number | null,
	retryCount: number,
	requestBody: unknown,
): number | null {
	if (typeof retryBackoff === 'number') {
		return Math.max(0, retryBackoff) * (1 << retryCount);
	}

	// No need to Math.max as we'll only set the sleep timer if the value is > 0 (and not equal)
	return retryBackoff(route, statusCode, retryCount, requestBody);
}

/**
 * Normalizes the timeout for aborting requests. Applies a Math.max(0, N) to prevent negative timeouts,
 * also deals with callbacks.
 *
 * @internal
 */
export function normalizeTimeout(timeout: GetTimeoutFunction | number, route: string, requestBody: unknown): number {
	if (typeof timeout === 'number') {
		return Math.max(0, timeout);
	}

	const result = timeout(route, requestBody);
	return Math.max(0, result);
}
