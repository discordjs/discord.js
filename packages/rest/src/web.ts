import { setDefaultStrategy } from './environment.js';
import type { RESTOptions } from './shared.js';
// This cast is needed because of a mismatch between the version of undici-types provided by @types/node and undici
setDefaultStrategy(fetch as unknown as RESTOptions['makeRequest']);
export * from './shared.js';
