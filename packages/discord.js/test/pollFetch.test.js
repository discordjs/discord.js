import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Routes } from 'discord-api-types/v10';
import { Client, DMChannel, Message } from '../src/index.js';

function createPoll(context, results) {
  const client = new Client({ intents: [] });
  context.after(() => client.destroy());
  const channel = new DMChannel(client, { id: '100000000000000001' });
  client.channels.cache.set(channel.id, channel);

  const data = {
    id: '100000000000000002',
    channel_id: channel.id,
    author: { id: '100000000000000003', username: 'Alice' },
    content: '',
    poll: {
      question: { text: 'Tea or coffee?' },
      answers: [
        { answer_id: 1, poll_media: { text: 'Tea' } },
        { answer_id: 2, poll_media: { text: 'Coffee' } },
      ],
      allow_multiselect: false,
    },
  };
  const message = new Message(client, {
    ...data,
    poll: { ...data.poll, results: { is_finalized: false, answer_counts: [{ id: 1, count: 3 }] } },
  });
  channel.messages.cache.set(message.id, message);
  const get = context.mock.method(client.rest, 'get', async () => ({ ...data, poll: { ...data.poll, results } }));

  return { poll: message.poll, get };
}

test('Poll.fetch refreshes a cached message and resets answers omitted from the results', async context => {
  const { poll, get } = createPoll(context, { is_finalized: true, answer_counts: [{ id: 2, count: 4 }] });
  const answer = poll.answers.get(1);
  assert.equal(answer.voteCount, 3);

  assert.equal(await poll.fetch(), poll);

  assert.equal(get.mock.callCount(), 1);
  assert.equal(get.mock.calls[0].arguments[0], Routes.channelMessage(poll.channelId, poll.messageId));
  assert.equal(poll.resultsFinalized, true);
  assert.equal(answer.voteCount, 0);
  assert.equal(poll.answers.get(2).voteCount, 4);
});

test('Poll.fetch updates the original poll and its answers after message eviction', async context => {
  const { poll, get } = createPoll(context, { is_finalized: true, answer_counts: [{ id: 1, count: 7 }] });
  const answer = poll.answers.get(1);
  const voters = answer.voters;
  const { cache } = poll.channel.messages;
  cache.delete(poll.messageId);

  assert.equal(await poll.fetch(), poll);

  assert.equal(get.mock.callCount(), 1);
  assert.equal(poll.resultsFinalized, true);
  assert.equal(poll.answers.get(1), answer);
  assert.equal(answer.voters, voters);
  assert.equal(answer.voteCount, 7);
  assert.equal(cache.get(poll.messageId).poll.answers.get(1).voteCount, 7);
});

test('Poll.fetch keeps known counts when the response has no results', async context => {
  const { poll } = createPoll(context);
  await poll.fetch();
  assert.equal(poll.answers.get(1).voteCount, 3);
});

test('Poll.fetch propagates request errors without changing the poll', async context => {
  const { poll, get } = createPoll(context);
  const error = new Error('Failed to fetch message');
  get.mock.mockImplementation(async () => {
    throw error;
  });

  await assert.rejects(poll.fetch(), error);
  assert.equal(poll.answers.get(1).voteCount, 3);
});
