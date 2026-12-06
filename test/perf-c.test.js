import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../src/core/perf-c.js';

// 0은 빈칸, 1은 벽
const grid = (rows) => ({ w: rows[0].length, h: rows.length, wall: (x, y) => rows[y][x] === '#' });

test('shouldFindShortestPathAroundWall', () => {
  const g = grid(['....', '.##.', '....']);
  const r = P.bfsPath(g, { x: 0, y: 1 }, { x: 3, y: 1 });
  assert.equal(r.path.length - 1, 5);
  assert.ok(r.expanded > 0);
});

test('shouldProcessAllQueuedJobsInOneFrameWhenNotSliced', () => {
  const q = P.createSlicedQueue(Infinity);
  q.push(Array.from({ length: 100 }, (_, i) => i));
  assert.equal(q.step().length, 100);
  assert.equal(q.step().length, 0);
});

test('shouldProcessAtMostPerFrameJobsWhenSliced', () => {
  const q = P.createSlicedQueue(10);
  q.push(Array.from({ length: 100 }, (_, i) => i));
  const counts = Array.from({ length: 11 }, () => q.step().length);
  assert.deepEqual(counts, [10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 0]);
});

test('shouldLowerScaleWhenGpuTimeOverBudget', () => {
  const s = P.nextScale(1, 30);
  assert.ok(s < 1 && s >= 0.5, `scale ${s}`);
});

test('shouldRaiseScaleBackWhenGpuTimeWellUnderBudget', () => {
  assert.ok(P.nextScale(0.6, 6) > 0.6);
  assert.equal(P.nextScale(0.95, 3), 1);
});

test('shouldNotGoBelowMinimumScale', () => {
  assert.equal(P.nextScale(0.5, 200), 0.5);
});

test('shouldCountTwoWhereTwoQuadsOverlap', () => {
  const m = P.overdrawMap(10, 10, [{ x: 0, y: 0, w: 4, h: 4 }, { x: 2, y: 2, w: 4, h: 4 }]);
  assert.equal(m[0], 1);
  assert.equal(m[3 * 10 + 3], 2);
  assert.equal(m[9 * 10 + 9], 0);
});

test('shouldPaintOnlyInsideCircleWhenShapeIsTight', () => {
  const quad = P.overdrawMap(20, 20, [{ x: 0, y: 0, w: 20, h: 20 }]);
  const circle = P.overdrawMap(20, 20, [{ x: 10, y: 10, r: 10 }]);
  assert.equal(circle[0], 0);
  assert.equal(circle[10 * 20 + 10], 1);
  const sum = (m) => m.reduce((a, b) => a + b, 0);
  assert.ok(sum(circle) < sum(quad) * 0.8);
});

test('shouldReportTotalAverageAndMaxOverdraw', () => {
  const st = P.overdrawStats(Uint16Array.from([0, 1, 3, 0, 2]));
  assert.deepEqual(st, { painted: 6, covered: 3, avg: 2, max: 3 });
});

test('shouldTakeSumOfCostsWhenOneWorker', () => {
  assert.equal(P.scheduleJobs([2, 3, 1, 4], 1).makespan, 10);
});

test('shouldFinishSoonerWhenJobsSpreadOverFourWorkers', () => {
  const costs = [2, 3, 1, 4, 2, 2, 3, 1];
  const one = P.scheduleJobs(costs, 1).makespan, four = P.scheduleJobs(costs, 4);
  assert.equal(one, 18);
  assert.ok(four.makespan <= one / 4 + 4, `makespan ${four.makespan}`);
  assert.deepEqual(new Set(four.spans.map((s) => s.worker)), new Set([0, 1, 2, 3]));
});

test('shouldKeepResultsInJobOrderWhenJobsFinishOutOfOrder', () => {
  const { spans } = P.scheduleJobs([5, 1, 1, 1], 2);
  const r = P.runInFinishOrder(spans, (job) => `적${job}`);
  assert.notDeepEqual(r.finishOrder, [0, 1, 2, 3]);
  assert.deepEqual(r.results, ['적0', '적1', '적2', '적3']);
});

test('shouldReuseReleasedSlotWithoutNewAllocation', () => {
  const pool = P.createPool(4);
  const a = pool.acquire();
  pool.release(a);
  const b = pool.acquire();
  assert.equal(b, a);
  assert.equal(pool.allocs, 4); // 처음에 만든 4개뿐
});

test('shouldPauseForGcWhenGarbageReachesThreshold', () => {
  const heap = P.createHeap({ gcAt: 3, baseMs: 4, msPerObject: 2 });
  for (let i = 0; i < 2; i++) heap.free(heap.alloc());
  assert.equal(heap.collect(), 0);
  heap.free(heap.alloc());
  assert.equal(heap.collect(), 10);
  assert.equal(heap.garbage, 0);
  assert.equal(heap.allocs, 3);
});

test('shouldShadeQuarterOfPixelsWhenTileRateIs2x2', () => {
  assert.equal(P.shadingCount([1, 1], 20), 800);
  assert.equal(P.shadingCount([2], 20), 100);
  assert.equal(P.shadingCount([4], 20), 25);
});

test('shouldGiveCoarseRateToEdgeAndDarkTiles', () => {
  // 16×9 타일, 오른쪽 위 한 칸만 어둡다
  const dark = (tx, ty) => tx === 15 && ty === 0;
  const rates = P.vrsRates(16, 9, dark);
  assert.equal(rates[4 * 16 + 8], 1); // 가운데
  assert.equal(rates[8 * 16 + 0], 2); // 왼쪽 아래 가장자리
  assert.equal(rates[0 * 16 + 15], 4); // 어두운 칸
});

test('shouldCopyOneSampleAcrossEachBlockWhenRateIs2', () => {
  // 4×2 이미지(한 픽셀 = RGBA 4바이트), 타일 4, rate 2 → 2×2 묶음마다 한 색
  const src = Uint8ClampedArray.from({ length: 4 * 2 * 4 }, (_, i) => Math.floor(i / 4) * 10);
  const out = P.applyVrs(src, 4, 2, [2], 4);
  const px = (x, y) => out[(y * 4 + x) * 4];
  assert.equal(px(0, 0), px(1, 1));
  assert.equal(px(2, 0), px(3, 1));
  assert.notEqual(px(0, 0), px(2, 0));
});

test('shouldListTopSectionsByTimeDescendingWithShare', () => {
  const secs = [{ name: 'AI', ms: 1 }, { name: '파티클', ms: 6 }, { name: '그림자', ms: 3 }];
  const top = P.topSections(secs, 2);
  assert.deepEqual(top.map((t) => t.name), ['파티클', '그림자']);
  assert.equal(top[0].pct, 60);
});

const GFX = [{ name: '그림자', ms: 4, util: 0.4 }, { name: '불투명', ms: 6, util: 0.9 }, { name: '후처리', ms: 3, util: 0.6 }];
const CMP = [{ name: '조명 컬링', ms: 2 }, { name: '파티클', ms: 2 }];

test('shouldTakeSumOfAllWorkWhenComputeWaitsOnGraphicsQueue', () => {
  const t = P.gpuTimeline(GFX, CMP, false);
  assert.equal(t.total, 17);
  assert.deepEqual(t.compute.map((c) => [c.start, c.end]), [[13, 15], [15, 17]]);
});

test('shouldFillIdleGpuTimeWithComputeWhenAsync', () => {
  const t = P.gpuTimeline(GFX, CMP, true);
  assert.equal(t.total, 13);
  assert.ok(Math.abs(t.compute[0].end - 10 / 3) < 1e-9);
  assert.ok(Math.abs(t.compute[1].end - 12.5) < 1e-9);
});

test('shouldLoadOneCacheLinePerEntityWhenFieldsInterleaved', () => {
  const addrs = P.fieldAddresses('aos', 16, { structBytes: 64, fieldBytes: 8 });
  assert.equal(P.cacheLines(addrs, 64).length, 16);
});

test('shouldLoadEighthOfCacheLinesWhenPositionsPacked', () => {
  const addrs = P.fieldAddresses('soa', 16, { structBytes: 64, fieldBytes: 8 });
  assert.deepEqual(P.cacheLines(addrs, 64), [0, 1]);
});

test('shouldThrottleAfterSeveralMinutesWhenRunningFlatOut', () => {
  const run = P.thermalRun({ minutes: 30, fpsCap: 60 });
  const first = run.find((x) => x.clock < 1);
  assert.ok(first && first.t > 5, `처음 느려진 시각 ${first && first.t}`);
  assert.ok(first.fps < 60);
});

test('shouldStayAtSteadyFpsWhenFrameRateCappedBelowThermalLimit', () => {
  const run = P.thermalRun({ minutes: 30, fpsCap: 45 });
  assert.ok(run.every((x) => x.clock === 1 && x.fps === 45));
  assert.ok(Math.max(...run.map((x) => x.temp)) < 42);
});
