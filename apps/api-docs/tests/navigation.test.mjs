import assert from 'node:assert/strict';
import test from 'node:test';
import { createNavigation } from '../src/ui/navigation-state.ts';

test('only the latest preload can commit, even when the router shares a promise', async () => {
	const navigation = createNavigation();
	const phases = [];
	const update = (phase) => phases.push(phase);
	const pending = Promise.withResolvers();
	const first = navigation.wait(pending.promise, update);
	const second = navigation.wait(pending.promise, update);
	pending.resolve();
	assert.deepEqual(await Promise.all([first, second]), [true, false]);
	assert.deepEqual(phases, ['loading', 'loading', 'idle']);
});

test('cancellation suppresses stale replies and a failed preload returns control to the router', async () => {
	const navigation = createNavigation();
	const phases = [];
	const update = (phase) => phases.push(phase);
	const stale = navigation.wait(Promise.resolve(), update);
	assert.equal(navigation.cancel(update), false);
	assert.equal(await stale, true);
	assert.equal(await navigation.wait(Promise.reject(Error('offline')), update), false);
	assert.deepEqual(phases, ['loading', 'idle', 'loading', 'idle']);
});
