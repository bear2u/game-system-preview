import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../src/core/perf-a.js';

test('shouldHoldFrameForTwoRefreshesWhenCostExceedsBudget', () => {
  assert.deepEqual([P.refreshesFor(10), P.refreshesFor(1000 / 60), P.refreshesFor(17), P.refreshesFor(40)], [1, 1, 2, 3]);
});

test('shouldStartNextFrameWhenPreviousIsShownWithVsync', () => {
  const tl = P.vsyncTimeline([10, 20, 10]);
  assert.deepEqual(tl.map((f) => [f.start, f.shown, f.refreshes]), [[0, 1, 1], [1, 3, 2], [3, 4, 1]]);
});

test('shouldKeepShowingLastFinishedFrameUntilNextOneIsShown', () => {
  const tl = P.vsyncTimeline([10, 40, 10]);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((r) => P.shownIndex(tl, r)), [-1, 0, 0, 0, 1, 2]);
});

test('shouldReportOverBudgetWhenSystemCostsSumPastSixtyFpsBudget', () => {
  const r = P.budgetReport([{ name: 'AI', ms: 9 }, { name: '물리', ms: 6 }, { name: '렌더', ms: 5 }]);
  assert.equal(r.total, 20);
  assert.equal(r.fits, false);
  assert.equal(r.refreshes, 2);
  assert.ok(Math.abs(r.over - (20 - 1000 / 60)) < 1e-9);
});

const near = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-6);

test('shouldShowFramesAtUnevenIntervalsWhenPresentedAsSoonAsReady', () => {
  const tl = P.asapTimeline(24, 5);
  assert.deepEqual(tl.map((f) => f.shown), [2, 3, 5, 6, 8]);
  assert.deepEqual(tl.map((f) => f.t), [0, 24, 48, 72, 96]);
  assert.ok(near(P.displayIntervals(tl), [1000 / 60, 2000 / 60, 1000 / 60, 2000 / 60]));
});

test('shouldShowFramesAtEvenIntervalsWhenPacedToVsync', () => {
  const tl = P.vsyncTimeline(Array(5).fill(24));
  assert.deepEqual(tl.map((f) => f.t), [0, 1, 2, 3, 4].map((i) => i * 2000 / 60));
  assert.ok(near(P.displayIntervals(tl), Array(4).fill(2000 / 60)));
});

test('shouldHoldOneImageForManyRefreshesWhenOneFrameHitches', () => {
  const tl = P.vsyncRun(8, (r) => (r === 3 ? 100 : 10));
  assert.deepEqual(tl.map((f) => [f.start, f.shown]), [[0, 1], [1, 2], [2, 3], [3, 9]]);
});

test('shouldFindHitchesThatHoldImageForThreeRefreshesOrMore', () => {
  const tl = P.vsyncTimeline([10, 40, 10, 100, 20]);
  assert.deepEqual(P.findHitches(tl, 3).map((f) => f.cost), [40, 100]);
});

test('shouldTakeNearestRankValueAsP99', () => {
  const values = Array.from({ length: 100 }, (_, i) => i + 1).reverse();
  assert.equal(P.percentile(values, 99), 99);
  assert.equal(P.percentile(values, 50), 50);
});

test('shouldAverageSlowestOnePercentForLowOnePercentFps', () => {
  const ms = [...Array(198).fill(10), 40, 60];
  assert.equal(P.lowOnePercentFps(ms), 20);
  assert.equal(P.lowOnePercentFps([10, 20, 50]), 20);
});

test('shouldShowLatestFinishedFrameWhenFramesRunBackToBackWithoutVsync', () => {
  const tl = P.freeTimeline([10, 10, 40, 10]);
  assert.deepEqual(tl.map((f) => [f.t, f.shown]), [[0, 1], [10, 2], [20, 4], [60, 5]]);
  assert.deepEqual([1, 2, 3, 4, 5].map((r) => P.shownIndex(tl, r)), [0, 1, 1, 2, 3]);
});

test('shouldHaveSameAverageButDifferentP99InPercentileDemo', async () => {
  const { PCT } = await import('../demos/perf-percentile.js');
  assert.ok(Math.abs(P.mean(PCT.off) - P.mean(PCT.on)) < 1e-9);
  assert.equal(P.percentile(PCT.off, 99), 60);
  assert.ok(P.percentile(PCT.on, 99) < 1000 / 60);
  assert.ok(P.lowOnePercentFps(PCT.off) < 20 && P.lowOnePercentFps(PCT.on) > 60);
});

test('shouldAddCpuCostForEveryDrawCall', () => {
  const cost = { base: 6, perCall: 0.03 };
  assert.ok(Math.abs(P.submitMs({ calls: 400 }, cost) - 18) < 1e-9);
  assert.ok(Math.abs(P.submitMs({ calls: 4 }, cost) - 6.12) < 1e-9);
});

test('shouldNeedOneDrawCallPerMaterialWhenBatchedByMaterial', () => {
  assert.equal(P.materialBatches(['돌', '나무', '돌', '보석', '나무']), 3);
});

test('shouldCountStateChangeEachTimeMaterialDiffersFromPrevious', () => {
  assert.equal(P.countStateChanges(['a', 'a', 'b', 'a', 'c', 'c']), 4);
  assert.equal(P.countStateChanges([]), 0);
});

test('shouldCutStateChangesToMaterialCountWhenSortedByMaterial', () => {
  const objs = [{ id: 1, m: 'b' }, { id: 2, m: 'a' }, { id: 3, m: 'b' }, { id: 4, m: 'c' }, { id: 5, m: 'a' }];
  const sorted = P.sortByMaterial(objs, (o) => o.m);
  assert.deepEqual(sorted.map((o) => o.id), [2, 5, 1, 3, 4]);
  assert.equal(P.countStateChanges(sorted.map((o) => o.m)), 3);
});

test('shouldDrawAllCopiesOfOneMeshInOneInstancedCall', () => {
  const objs = [{ mesh: '나무', x: 1 }, { mesh: '바위', x: 2 }, { mesh: '나무', x: 3 }, { mesh: '나무', x: 4 }];
  const draws = P.instancedDraws(objs, (o) => o.mesh);
  assert.deepEqual(draws.map((d) => [d.mesh, d.instances.map((o) => o.x)]), [['나무', [1, 3, 4]], ['바위', [2]]]);
});

test('shouldShrinkFillCostWithPixelCountAndTextureCostWithTextureSize', () => {
  const parts = { vertex: 2, fill: 12, tex: 8 };
  assert.equal(P.gpuMs(parts), 22);
  assert.equal(P.gpuMs(parts, { texScale: 0.25 }), 16);
  assert.equal(P.gpuMs(parts, { scale: 0.5, texScale: 0.25 }), 7);
});

test('shouldNotSpeedUpWhenResolutionDropsIfCpuBound', () => {
  const gpu = { vertex: 3, fill: 9 };
  assert.equal(P.frameMs(22, P.gpuMs(gpu)), 22);
  assert.equal(P.frameMs(22, P.gpuMs(gpu, { scale: 0.5 })), 22);
});

test('shouldSpeedUpWhenResolutionDropsIfGpuBound', () => {
  const gpu = { vertex: 3, fill: 21 };
  assert.equal(P.frameMs(8, P.gpuMs(gpu)), 24);
  assert.equal(P.frameMs(8, P.gpuMs(gpu, { scale: 0.5 })), 8.25);
});

test('shouldCheckEveryObjectOneByOneWhenCpuDecidesWhatToDraw', () => {
  const r = P.cpuDriven({ n: 512, visible: 120 }, { perCheck: 0.03, perCall: 0.05 });
  assert.ok(Math.abs(r.cpu - (512 * 0.03 + 120 * 0.05)) < 1e-9);
  assert.equal(r.calls, 120);
});

test('shouldCheckObjectsInWavesOfLanesWhenGpuDecidesWhatToDraw', () => {
  const r = P.gpuDriven({ n: 512 }, { lanes: 64, perWave: 0.05, submit: 0.3 });
  assert.equal(r.waves, 8);
  assert.ok(Math.abs(r.gpu - 0.4) < 1e-9);
  assert.equal(r.cpu, 0.3);
  assert.equal(r.calls, 1);
});

const ID_COST = { submit: 1, cull: 2, readback: 3, draw: 6 };

test('shouldMakeCpuWaitForGpuWhenDrawCountIsReadBack', () => {
  const r = P.indirectFrame(ID_COST, false);
  assert.deepEqual([r.total, r.cpuWait, r.gpuIdle], [13, 5, 4]);
});

test('shouldNotWaitWhenGpuReadsDrawArgsFromBufferItWrote', () => {
  const r = P.indirectFrame(ID_COST, true);
  assert.deepEqual([r.total, r.cpuWait, r.gpuIdle], [9, 0, 0]);
});
