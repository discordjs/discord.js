import { expectTypeOf, test } from 'vitest';
import type { RequestInitLike, ResponseLike, RESTOptions } from '../src/index.js';

test('global fetch can be used as a request strategy', () => {
	expectTypeOf<RequestInitLike>().toExtend<RequestInit>();
	expectTypeOf(fetch).toExtend<RESTOptions['makeRequest']>();
});

test('global responses are assignable to ResponseLike', () => {
	expectTypeOf<Response>().toExtend<ResponseLike>();
});
