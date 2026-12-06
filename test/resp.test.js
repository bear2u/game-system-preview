import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDebounce, createThrottle, createFrameQueue, createInputPipeline, pressFeedback, listView, createOptimisticList, createLoader, loadTrigger, loadingScreenFrames, qualityAt, nextQualityLevel, buildFor } from '../src/core/resp.js';

// 프레임마다 입력 여부를 넣고, 처리된 프레임 목록을 돌려준다
const run = (filter, presses, frames) => {
  const fired = [];
  for (let f = 0; f < frames; f++) if (filter.step(f, presses.includes(f))) fired.push(f);
  return fired;
};

test('shouldFireOnceAfterQuietPeriodWhenDebounced', () => {
  const d = createDebounce(18);
  assert.deepEqual(run(d, [0, 5, 10], 60), [28]);
});

test('shouldFireAtMostOncePerIntervalWhenThrottled', () => {
  const t = createThrottle(18);
  assert.deepEqual(run(t, [0, 5, 10, 17, 18, 20, 40], 60), [0, 18, 40]);
});

test('shouldReturnValueAfterQueueLengthFrames', () => {
  const q = createFrameQueue(2);
  assert.deepEqual(['a', 'b', 'c', 'd'].map((v) => q.push(v)), [null, null, 'a', 'b']);
});

// 0프레임에 한 번 누르고, 화면에 처음 반응이 보이는 프레임 번호를 찾는다
const firstReaction = (cfg) => {
  const p = createInputPipeline(cfg);
  for (let f = 0; f < 30; f++) if (p.step(f === 0) !== null) return f;
  return null;
};

test('shouldShowFirstReactionAfterSumOfPipelineDelays', () => {
  assert.equal(firstReaction({ pollDelay: 1, hiddenWindup: 4, displayQueue: 2 }), 7);
});

test('shouldShowReactionNextFrameWhenInputReadFirstAndPoseChangesAtOnce', () => {
  assert.equal(firstReaction({ pollDelay: 0, hiddenWindup: 0, displayQueue: 1 }), 1);
});

test('shouldAcknowledgePressOnSameFrameWhenImmediateFeedbackOn', () => {
  assert.deepEqual(pressFeedback(0, { immediate: true, resultDelay: 24 }), { ack: true, result: false });
});

test('shouldShowNothingUntilResultWhenImmediateFeedbackOff', () => {
  const off = { immediate: false, resultDelay: 24 };
  assert.deepEqual([0, 23, 24].map((f) => pressFeedback(f, off).ack), [false, false, true]);
});

test('shouldShowSkeletonForEachSlotNotYetLoaded', () => {
  assert.deepEqual(listView([true, false, false], { skeleton: true }), { spinner: false, slots: ['content', 'skeleton', 'skeleton'] });
});

test('shouldShowSpinnerUntilAllSlotsLoadedWhenSkeletonOff', () => {
  assert.deepEqual(listView([true, false], { skeleton: false }), { spinner: true, slots: ['hidden', 'hidden'] });
  assert.deepEqual(listView([true, true], { skeleton: false }), { spinner: false, slots: ['content', 'content'] });
});

test('shouldShowItemBeforeServerAnswersWhenOptimistic', () => {
  const list = createOptimisticList({ optimistic: true });
  list.request('sword');
  assert.deepEqual(list.items, [{ id: 'sword', status: 'pending' }]);
});

test('shouldShowItemOnlyAfterServerOkWhenNotOptimistic', () => {
  const list = createOptimisticList({ optimistic: false });
  list.request('sword');
  assert.deepEqual(list.items, []);
  list.resolve('sword', true);
  assert.deepEqual(list.items, [{ id: 'sword', status: 'confirmed' }]);
});

test('shouldRollBackItemWhenServerRejectsOptimisticRequest', () => {
  const list = createOptimisticList({ optimistic: true });
  list.request('sword');
  list.request('crown');
  list.resolve('crown', false);
  assert.deepEqual(list.items, [{ id: 'sword', status: 'pending' }]);
});

test('shouldKeepItemPositionWhenServerConfirms', () => {
  const list = createOptimisticList({ optimistic: true });
  list.request('sword');
  list.request('potion');
  list.resolve('sword', true);
  assert.deepEqual(list.items.map((i) => i.status), ['confirmed', 'pending']);
});

test('shouldBeReadyOnlyAfterDurationFramesOfLoading', () => {
  const l = createLoader(3);
  l.start();
  const ready = [1, 2, 3].map(() => (l.tick(), l.ready));
  assert.deepEqual(ready, [false, false, true]);
});

test('shouldStartLoadingNearDoorWhenPrefetchOnButOnlyAtDoorWhenOff', () => {
  const door = { doorX: 260, radius: 150 };
  assert.equal(loadTrigger({ x: 120, prefetch: true, ...door }), true);
  assert.equal(loadTrigger({ x: 120, prefetch: false, ...door }), false);
  assert.equal(loadTrigger({ x: 260, prefetch: false, ...door }), true);
});

test('shouldShowNoLoadingScreenWhenCorridorLastsLongerThanLoad', () => {
  assert.equal(loadingScreenFrames({ load: 90, cover: 96 }), 0);
});

test('shouldShowRemainderAsLoadingScreenWhenLoadOutlastsCover', () => {
  assert.equal(loadingScreenFrames({ load: 90, cover: 0 }), 90);
  assert.equal(loadingScreenFrames({ load: 90, cover: 60 }), 30);
});

test('shouldDropShadowsFirstAndResolutionLast', () => {
  assert.deepEqual(qualityAt(0), { shadows: true, particles: true, scale: 1 });
  assert.deepEqual(qualityAt(1), { shadows: false, particles: true, scale: 1 });
  assert.deepEqual(qualityAt(2), { shadows: false, particles: false, scale: 1 });
  assert.deepEqual(qualityAt(3), { shadows: false, particles: false, scale: 0.75 });
});

test('shouldLowerQualityOneStepWhenFrameTimeOverBudget', () => {
  assert.equal(nextQualityLevel(0, 25), 1);
  assert.equal(nextQualityLevel(3, 25), 3);
  assert.equal(nextQualityLevel(1, 14), 1);
});

test('shouldRestoreQualityStepWhenFrameTimeWellUnderBudget', () => {
  assert.equal(nextQualityLevel(2, 8), 1);
  assert.equal(nextQualityLevel(0, 8), 0);
});

const FEATURES = [{ name: 'menu', needs: null }, { name: 'reflection', needs: 'reflection' }];
const LOW = { reflection: false };
const HIGH = { reflection: true };

test('shouldRunBaseMenuOnLowEndDeviceWithProgressiveEnhancement', () => {
  assert.deepEqual(buildFor(LOW, FEATURES, 'progressive'), { runs: true, features: ['menu'] });
});

test('shouldAddReflectionOnlyWhenDeviceSupportsIt', () => {
  assert.deepEqual(buildFor(HIGH, FEATURES, 'progressive'), { runs: true, features: ['menu', 'reflection'] });
});

test('shouldNotRunOnLowEndDeviceWhenBuiltOnlyForHighEnd', () => {
  assert.deepEqual(buildFor(LOW, FEATURES, 'high-only'), { runs: false, features: [] });
  assert.deepEqual(buildFor(HIGH, FEATURES, 'high-only'), { runs: true, features: ['menu', 'reflection'] });
});
