import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../src/core/perf-b.js';

// ---- LOD(디테일 수준) ----
test('shouldPickCoarserLodAsDistanceGrows', () => {
  const near = [60, 120];
  assert.deepEqual([10, 59, 60, 119, 120, 300].map((d) => P.selectLod(d, near)), [0, 0, 1, 1, 2, 2]);
});

test('shouldKeepPreviousLodWhenDistanceWithinHysteresisMargin', () => {
  const t = [60, 120];
  // 0단계였다면 60을 조금 넘어도 margin(8) 안에서는 0을 유지, 넘으면 1
  assert.equal(P.selectLodSticky(0, 64, t, 8), 0);
  assert.equal(P.selectLodSticky(0, 69, t, 8), 1);
  // 1단계였다면 60보다 조금 가까워져도 1을 유지
  assert.equal(P.selectLodSticky(1, 56, t, 8), 1);
  assert.equal(P.selectLodSticky(1, 51, t, 8), 0);
});

// ---- 컬링 ----
// 카메라는 원점에서 +x 방향, 시야 90도, 최대 거리 100, 화면 크기(반지름/거리) 0.03 미만은 작음
const CAM = { x: 0, y: 0, dir: 0 };
const VIEW = { fov: Math.PI / 2, far: 100, minSize: 0.03, walls: [] };

test('shouldCullObjectOutsideViewAngleAsFrustum', () => {
  assert.equal(P.cullReason({ x: 50, y: 0, r: 4 }, CAM, VIEW), null);
  assert.equal(P.cullReason({ x: -30, y: 0, r: 4 }, CAM, VIEW), 'frustum');
  assert.equal(P.cullReason({ x: 20, y: 40, r: 4 }, CAM, VIEW), 'frustum');
  // 중심은 시야 밖이지만 가장자리가 걸치면 남긴다
  assert.equal(P.cullReason({ x: 20, y: 22, r: 4 }, CAM, VIEW), null);
});

test('shouldCullObjectBeyondFarDistance', () => {
  assert.equal(P.cullReason({ x: 99, y: 0, r: 6 }, CAM, VIEW), null);
  assert.equal(P.cullReason({ x: 110, y: 0, r: 6 }, CAM, VIEW), 'distance');
});

test('shouldCullObjectWhoseScreenSizeIsTooSmall', () => {
  // 반지름 1.5를 80px 앞에서 보면 1.5/80 ≈ 0.019 < 0.03
  assert.equal(P.cullReason({ x: 80, y: 0, r: 1.5 }, CAM, VIEW), 'small');
  // 같은 크기라도 가까우면 화면에서 커서 남긴다
  assert.equal(P.cullReason({ x: 30, y: 0, r: 1.5 }, CAM, VIEW), null);
});

test('shouldCullObjectFullyHiddenBehindWallButKeepPartlyVisibleOne', () => {
  const view = { ...VIEW, walls: [{ x1: 40, y1: -20, x2: 40, y2: 20 }] };
  assert.equal(P.cullReason({ x: 70, y: 0, r: 5 }, CAM, view), 'occluded');
  // 벽 끝에 걸쳐 일부가 보이면 남긴다
  assert.equal(P.cullReason({ x: 70, y: 36, r: 5 }, CAM, view), null);
  // 벽보다 앞에 있으면 남긴다
  assert.equal(P.cullReason({ x: 30, y: 0, r: 5 }, CAM, view), null);
});

test('shouldSplitObjectsIntoDrawnAndOneCullReasonEachSoCountsAddUp', () => {
  const view = { ...VIEW, walls: [{ x1: 40, y1: -20, x2: 40, y2: 20 }] };
  const objs = [{ x: 30, y: 0, r: 5 }, { x: -30, y: 0, r: 4 }, { x: 130, y: 0, r: 4 }, { x: 80, y: 30, r: 1.5 }, { x: 70, y: 0, r: 5 }];
  const r = P.cullAll(objs, CAM, view);
  assert.deepEqual(r.drawn, [0]);
  assert.deepEqual(r.counts, { frustum: 1, distance: 1, small: 1, occluded: 1 });
  // 컬링을 끄면 전부 그리기 목록에 들어간다
  assert.deepEqual(P.cullAll(objs, CAM, view, false).drawn, [0, 1, 2, 3, 4]);
});

// ---- 스트리밍 ----
// 칸 격자 10×6, 칸 번호 = y*10 + x, 거리는 칸 중심 사이 거리(칸 단위)
const GRID = { cols: 10, rows: 6 };

test('shouldLoadNearestMissingCellsFirstWithinBudget', () => {
  const r = P.streamStep(new Set([44]), { x: 4, y: 4 }, { ...GRID, loadR: 1.5, unloadR: 2.5, budget: 3 });
  // 플레이어 칸(44)은 이미 있음 → 거리 1인 이웃 4칸 중 3칸만 이번 프레임에
  assert.equal(r.load.length, 3);
  assert.ok(r.load.every((i) => [34, 43, 45, 54].includes(i)));
  assert.deepEqual(r.unload, []);
});

test('shouldUnloadOnlyCellsBeyondUnloadRadius', () => {
  // 플레이어가 (4,4)에 있을 때: 42(거리 2)는 loadR 밖이지만 unloadR 안이라 남기고, 40(거리 4)은 내보낸다
  const r = P.streamStep(new Set([44, 34, 43, 45, 54, 42, 40]), { x: 4, y: 4 }, { ...GRID, loadR: 1.5, unloadR: 2.5, budget: 0 });
  assert.deepEqual(r.unload, [40]);
});

// ---- HLOD ----
test('shouldDrawOneMergedProxyForFarClusterAndEachMemberForNearCluster', () => {
  const clusters = [
    { x: 0, y: 0, members: [{ x: -5, y: 0 }, { x: 5, y: 0 }, { x: 0, y: 5 }] },
    { x: 200, y: 0, members: [{ x: 195, y: 0 }, { x: 205, y: 0 }] },
  ];
  const list = P.hlodDrawList(clusters, { x: 10, y: 0 }, 80);
  assert.deepEqual(list.map((d) => [d.kind, d.cluster]), [['member', 0], ['member', 0], ['member', 0], ['proxy', 1]]);
});

test('shouldMergeClusterIntoConvexHullAroundAllMembers', () => {
  const pts = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 5, y: 5 }, { x: 3, y: 7 }];
  const hull = P.convexHull(pts);
  assert.equal(hull.length, 4);
  assert.ok(!hull.some((p) => p.x === 5 && p.y === 5));
});

// ---- 임포스터 ----
test('shouldPickNearestPreCapturedAngleForImpostor', () => {
  const step = (Math.PI * 2) / 8;
  assert.equal(P.impostorFrame(0, 8), 0);
  assert.equal(P.impostorFrame(step * 0.4, 8), 0);
  assert.equal(P.impostorFrame(step * 0.6, 8), 1);
  assert.equal(P.impostorFrame(-step * 0.6, 8), 7);
  assert.equal(P.impostorFrame(Math.PI * 2 + step * 3, 8), 3);
});

// ---- 에셋 압축 ----
test('shouldRebuildTwoColorBlockExactlyAfterBc1RoundTrip', () => {
  const black = [0, 0, 0], white = [255, 255, 255];
  const block = Array.from({ length: 16 }, (_, i) => (i % 3 ? black : white));
  assert.deepEqual(P.decodeBC1(P.encodeBC1(block)), block);
});

test('shouldMakeBc1TextureEightTimesSmallerThanRawRgba', () => {
  assert.equal(P.textureBytes(48, 48, 'rgba8'), 9216);
  assert.equal(P.textureBytes(48, 48, 'bc1'), 1152);
});

test('shouldLoseColorWhenBlockHasMoreThanFourColors', () => {
  // 빨강·초록·파랑·노랑이 섞인 칸은 한 줄 위의 4색으로 다 표현할 수 없다
  const cols = [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0]];
  const block = Array.from({ length: 16 }, (_, i) => cols[i % 4]);
  const out = P.decodeBC1(P.encodeBC1(block));
  assert.ok(out.some((p, i) => p.join() !== block[i].join()));
});

test('shouldQuantizeMeshVerticesWithinHalfStepAndQuarterSize', () => {
  const pts = [{ x: 0, y: 0 }, { x: 33.3, y: 10.7 }, { x: 100, y: 50 }];
  const q = P.quantizeMesh(pts, 8);
  const step = 100 / 255;
  q.points.forEach((p, i) => {
    assert.ok(Math.abs(p.x - pts[i].x) <= step / 2 + 1e-9);
    assert.ok(Math.abs(p.y - pts[i].y) <= step / 2 + 1e-9);
  });
  // 좌표 하나: float32 4바이트 → 8비트 1바이트
  assert.deepEqual([q.rawBytes, q.bytes], [24, 6]);
});

// ---- 셰이더 사전 컴파일/파이프라인 캐시 ----
test('shouldStallForCompileTimeOnFirstUseOfUncompiledShader', () => {
  const cache = P.createShaderCache({ compileMs: 150 });
  assert.equal(cache.use('fire'), 150);
});

test('shouldNotStallOnSecondUseOfSameShader', () => {
  const cache = P.createShaderCache({ compileMs: 150 });
  assert.deepEqual([cache.use('fire'), cache.use('fire'), cache.use('water')], [150, 0, 150]);
});

test('shouldNotStallWhenShadersPrecompiledFromPipelineCacheAtLoad', () => {
  // 지난번 실행에서 저장한 목록(파이프라인 캐시)으로 로딩 중에 미리 번역해 둔다
  const first = P.createShaderCache({ compileMs: 150 });
  first.use('fire'); first.use('water');
  const next = P.createShaderCache({ compileMs: 150, precompiled: first.saved() });
  assert.deepEqual([next.use('fire'), next.use('water'), next.use('glass')], [0, 0, 150]);
});

// ---- 계층적 Z 버퍼(HZB) ----
test('shouldBuildEachHzbLevelFromFarthestOfTwoChildren', () => {
  const levels = P.buildHzb([1, 5, 2, 2, 9, 3, 4, 4]);
  assert.deepEqual(levels, [[1, 5, 2, 2, 9, 3, 4, 4], [5, 2, 9, 4], [5, 9], [9]]);
});

test('shouldCheckWideObjectWithAtMostTwoCellsOfCoarserHzbLevel', () => {
  const levels = P.buildHzb([9, 9, 3, 3, 3, 3, 3, 3, 9, 9, 9, 9, 9, 9, 9, 9]);
  // 2~7번 칸(폭 6)을 덮는 물체 → 2층(4칸 요약)의 0, 1번 두 칸만 본다
  const r = P.hzbTest(levels, 2, 7, 5);
  assert.deepEqual([r.level, r.cells], [2, [0, 1]]);
  assert.equal(r.checks, 2);
});

test('shouldReportOccludedOnlyWhenObjectIsBehindFarthestDepthInCheckedCells', () => {
  const levels = P.buildHzb([9, 9, 3, 3, 3, 3, 3, 3, 9, 9, 9, 9, 9, 9, 9, 9]);
  assert.equal(P.hzbTest(levels, 4, 7, 5).occluded, true); // 벽(3) 뒤 깊이 5
  assert.equal(P.hzbTest(levels, 4, 7, 2).occluded, false); // 벽보다 앞
  assert.equal(P.hzbTest(levels, 6, 9, 5).occluded, false); // 일부가 하늘(9) 쪽으로 나옴
});

// ---- 셰이더 순열 ----
test('shouldMultiplyOptionChoicesIntoPermutationCount', () => {
  assert.equal(P.countPermutations([2, 2, 4, 3]), 48);
  assert.equal(P.countPermutations([]), 1);
});

test('shouldCountOnlyDistinctCombinationsUsedByMaterials', () => {
  const mats = [
    { shadow: 1, fog: 0, skin: 0 },
    { shadow: 1, fog: 0, skin: 1 },
    { shadow: 1, fog: 0, skin: 0 },
    { shadow: 0, fog: 1, skin: 0 },
  ];
  assert.equal(P.usedPermutations(mats, ['shadow', 'fog', 'skin']), 3);
  // 아직 켜지지 않은 옵션(skin)은 구분하지 않는다
  assert.equal(P.usedPermutations(mats, ['shadow', 'fog']), 2);
});

// ---- 레지스터 압박/점유율 ----
test('shouldFitFewerWarpsWhenEachUsesMoreRegisters', () => {
  const sm = { regFile: 256, maxWarps: 8 };
  assert.deepEqual([32, 64, 96, 128].map((r) => P.occupancy(r, sm)), [8, 4, 2, 2]);
  assert.equal(P.occupancy(16, sm), 8); // 최대 개수를 넘지는 않는다
});

test('shouldKeepAluBusierWhenMoreWarpsHideMemoryWait', () => {
  // 워프마다 계산 4사이클 → 메모리 기다림 16사이클을 반복. 계산기(ALU)는 한 번에 워프 하나만 돌린다.
  const busy = (warps) => {
    const sim = P.createWarpSim({ warps, compute: 4, wait: 16 });
    let n = 0;
    for (let c = 0; c < 200; c++) if (sim.step().alu >= 0) n++;
    return n / 200;
  };
  assert.equal(busy(1), 0.2);
  assert.ok(busy(2) < 0.45);
  assert.ok(busy(8) > 0.95);
});
