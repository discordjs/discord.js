/* eslint-disable no-promise-executor-return */
import { Buffer } from 'node:buffer';
import { once } from 'node:events';
import { pipeline } from 'node:stream/promises';
import { describe, test, expect } from 'vitest';
import { SILENCE_FRAME } from '../src/audio/AudioPlayer';
import { AudioReceiveStream, EndBehaviorType } from '../src/receive/AudioReceiveStream';

const DUMMY_PACKET = { payload: Buffer.allocUnsafe(16), sequence: 0, timestamp: 0, ssrc: 0 };
const SILENCE_PACKET = { payload: SILENCE_FRAME, sequence: 0, timestamp: 0, ssrc: 0 };

async function wait(ms: number) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

async function stepSilence(stream: AudioReceiveStream, increment: number) {
	stream.push(SILENCE_PACKET);
	await wait(increment);
	expect(stream.readable).toEqual(true);
}

describe('AudioReceiveStream', () => {
	test('Manual end behavior', async () => {
		const stream = new AudioReceiveStream({ end: { behavior: EndBehaviorType.Manual } });
		stream.push(DUMMY_PACKET);
		expect(stream.readable).toEqual(true);
		await wait(200);
		stream.push(DUMMY_PACKET);
		expect(stream.readable).toEqual(true);
		stream.push(null);
		await wait(200);
		expect(stream.readable).toEqual(false);
	});

	test('AfterSilence end behavior', async () => {
		const duration = 100;
		const increment = 20;

		const stream = new AudioReceiveStream({ end: { behavior: EndBehaviorType.AfterSilence, duration } });
		stream.resume();

		for (let step = increment; step < duration / 2; step += increment) {
			await stepSilence(stream, increment);
		}

		stream.push(DUMMY_PACKET);

		await wait(duration);
		expect(stream.readableEnded).toEqual(true);
	});

	test('AfterInactivity end behavior', async () => {
		const duration = 100;
		const increment = 20;

		const stream = new AudioReceiveStream({ end: { behavior: EndBehaviorType.AfterInactivity, duration: 100 } });
		stream.resume();

		for (let index = increment; index < duration / 2; index += increment) {
			await stepSilence(stream, increment);
		}

		stream.push(DUMMY_PACKET);

		for (let index = increment; index < duration; index += increment) {
			await stepSilence(stream, increment);
		}

		await wait(increment);
		expect(stream.readableEnded).toEqual(false);

		await wait(duration - increment);

		expect(stream.readableEnded).toEqual(true);
	});

	test('Stream ends after pushing null', async () => {
		const stream = new AudioReceiveStream({ end: { behavior: EndBehaviorType.AfterInactivity, duration: 100 } });
		stream.resume();

		stream.push(DUMMY_PACKET);

		expect(stream.readable).toEqual(true);
		expect(stream.readableEnded).toEqual(false);
		expect(stream.destroyed).toEqual(false);

		stream.push(null);
		await wait(50);

		expect(stream.readable).toEqual(false);
		expect(stream.readableEnded).toEqual(true);
		expect(stream.destroyed).toEqual(true);
	});

	test('finish() lets a slow consumer read the buffered packets', async () => {
		const stream = new AudioReceiveStream({ end: { behavior: EndBehaviorType.AfterSilence, duration: 20 } });
		let received = 0;
		const finished = pipeline(stream, async (packets) => {
			for await (const _packet of packets) {
				received++;
				await wait(5);
			}
		});

		for (let index = 0; index < 20; index++) {
			stream.push(DUMMY_PACKET);
		}

		stream.finish();
		await finished;

		expect(received).toEqual(20);
		expect(stream.destroyed).toEqual(true);
	});

	test('finish() destroys a stream that is not being read', async () => {
		const stream = new AudioReceiveStream({ end: { behavior: EndBehaviorType.Manual } });
		stream.push(DUMMY_PACKET);

		stream.finish();
		await once(stream, 'close');

		expect(stream.destroyed).toEqual(true);
	});

	test('finish() ignores packets that arrive afterwards', async () => {
		const stream = new AudioReceiveStream({ end: { behavior: EndBehaviorType.Manual } });
		const errors: Error[] = [];
		stream.on('error', (error) => errors.push(error));
		stream.resume();

		stream.finish();
		stream.push(DUMMY_PACKET);
		await once(stream, 'close');

		expect(errors).toEqual([]);
		expect(stream.readableEnded).toEqual(true);
	});

	test('finish() closes a stream that does not destroy itself', async () => {
		const stream = new AudioReceiveStream({ end: { behavior: EndBehaviorType.Manual }, autoDestroy: false });
		stream.resume();

		stream.finish();
		await wait(50);

		expect(stream.destroyed).toEqual(true);
	});
});
