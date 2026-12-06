import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createChannel, createPredictedClient } from '../src/core/net.js';

test('shouldDeliverMessageAfterLatencyFrames', () => {
  const ch = createChannel({ latency: 3 });
  ch.send('hi');
  assert.deepEqual([ch.tick(), ch.tick(), ch.tick()], [[], [], ['hi']]);
});

const apply = (state, input) => ({ x: state.x + input.dx });

test('shouldMoveLocallyImmediatelyWhenPredicting', () => {
  const c = createPredictedClient({ initial: { x: 0 }, apply, predict: true });
  c.input({ seq: 1, dx: 2 });
  assert.equal(c.state.x, 2);
});

test('shouldNotMoveLocallyWithoutPrediction', () => {
  const c = createPredictedClient({ initial: { x: 0 }, apply, predict: false });
  c.input({ seq: 1, dx: 2 });
  assert.equal(c.state.x, 0);
});

test('shouldReapplyUnacknowledgedInputsOnServerState', () => {
  const c = createPredictedClient({ initial: { x: 0 }, apply, predict: true });
  c.input({ seq: 1, dx: 2 });
  c.input({ seq: 2, dx: 2 });
  c.input({ seq: 3, dx: 2 });
  c.receive({ ackSeq: 1, state: { x: 5 } }); // 서버가 보정한 위치
  assert.equal(c.state.x, 9);
});
