import { shouldUseGlobalFetchAndWebSocket } from '@discordjs/util';
import { setDefaultStrategy } from './environment.js';
import type { RESTOptions } from './shared.js';
import { makeRequest } from './strategies/undiciRequest.js';
// This cast is needed because of a mismatch between the version of undici-types provided by @types/node and undici

setDefaultStrategy(shouldUseGlobalFetchAndWebSocket() ? (fetch as unknown as RESTOptions['makeRequest']) : makeRequest);
export * from './shared.js';
export { toUndiciRequestInit } from './strategies/undiciRequest.js';
