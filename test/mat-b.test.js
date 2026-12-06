import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/core/mat-b.js';

// 4x4 무늬: 칸마다 다른 값 (회전·오프셋이 바뀌면 값이 달라진다)
const tile = { size: 4, px: Array.from({ length: 16 }, (_, i) => i) };

test('shouldRepeatEveryTilePeriodWhenTiled', () => {
  const look = (x, y) => M.tiledLookup(tile, x, y);
  assert.equal(M.repeatScore(look, 32, 16, 4), 1);
});

test('shouldBreakRepetitionWhenBombedWithRandomRotationAndOffset', () => {
  const look = (x, y) => M.bombedLookup(tile, x, y, 4, 7);
  assert.ok(M.repeatScore(look, 32, 16, 4) < 0.4);
  // 값은 모두 원래 무늬에서 온다 (새 색을 만들지 않는다)
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) assert.ok(tile.px.includes(look(x, y)));
});

test('shouldPlaceLandmarkOncePerTileWhenMakingGrassTile', () => {
  const t = M.makeGrassTile(16, 3);
  assert.equal(t.px.length, 256);
  assert.equal(t.px.filter((v) => v === M.GRASS.flower).length, 5);
  assert.ok(t.px.filter((v) => v === M.GRASS.rock).length >= 4);
});

test('shouldCountOnlyLandmarkTexelsWhenRepeatFilterGiven', () => {
  const grass = M.makeGrassTile(16, 5);
  const isMark = (v) => v === M.GRASS.flower || v === M.GRASS.rock;
  const tiled = M.repeatScore((x, y) => M.tiledLookup(grass, x, y), 160, 90, 16, isMark);
  const bombed = M.repeatScore((x, y) => M.bombedLookup(grass, x, y, 16, 11), 160, 90, 16, isMark);
  assert.equal(tiled, 1);
  assert.ok(bombed < 0.15, `bombed ${bombed}`);
});

// 3x3 데칼: 가운데 2, 나머지 1
const hole = { size: 3, px: [1, 1, 1, 1, 2, 1, 1, 1, 1] };

test('shouldKeepDecalInSurfaceLocalTexelsWhenSurfaceMoves', () => {
  const wall = M.createSurface({ x: 100, y: 50, tw: 10, th: 10, scale: 2 });
  M.stampDecal(wall, 111, 61, hole); // 국소 텍셀 (5, 5)
  const before = M.decalMask(wall);
  assert.equal(before[5 * 10 + 5], 2);
  wall.x += 30; // 벽이 움직여도 자국은 같은 텍셀에 붙어 있다
  assert.deepEqual(M.decalMask(wall), before);
});

test('shouldClipDecalAtSurfaceEdgeWhenStampedNearCorner', () => {
  const wall = M.createSurface({ x: 0, y: 0, tw: 4, th: 4, scale: 1 });
  M.stampDecal(wall, 0, 0, hole); // 가운데가 모서리 텍셀 → 2x2만 남는다
  const mask = M.decalMask(wall);
  assert.equal(mask.length, 16);
  assert.equal(mask.filter((v) => v > 0).length, 4);
  assert.equal(mask[0], 2);
});

// 10x10 격자 안쪽 아래에 6x4 상자 (x 2..7, y 6..9) — 바닥(y=9)까지 꽉 참
const boxGrid = () => M.solidGrid(10, 10, [{ x: 2, y: 6, w: 6, h: 4 }]);

test('shouldExposeOuterCornerMoreThanFlatTopWhenMeasuringOpenNeighbours', () => {
  const g = boxGrid();
  const corner = M.exposure(g, 2, 6, 1);
  const flat = M.exposure(g, 5, 6, 1);
  assert.ok(corner > flat, `${corner} > ${flat}`);
  assert.equal(M.exposure(g, 0, 0, 1), 1);
});

test('shouldWearOuterCornersFirstAndGrimeInnerCornersAsAgeGrows', () => {
  // 바닥(y 8..9) 위에 넓은 상자 (x 4..11, y 3..7)
  const g = M.solidGrid(16, 10, [{ x: 0, y: 8, w: 16, h: 2 }, { x: 4, y: 3, w: 8, h: 5 }]);
  const opts = (age) => ({ r: 2, age });
  assert.equal(M.weatherAt(g, 4, 3, opts(0)), M.WEATHER.none); // 새것: 아무 데도 안 닳음
  assert.equal(M.weatherAt(g, 4, 3, opts(1)), M.WEATHER.wear); // 상자 바깥 모서리
  assert.equal(M.weatherAt(g, 7, 3, opts(1)), M.WEATHER.none); // 상자 윗면 가운데
  assert.equal(M.weatherAt(g, 3, 8, opts(1)), M.WEATHER.grime); // 상자와 바닥이 만나는 구석
  assert.equal(M.weatherAt(g, 1, 8, opts(1)), M.WEATHER.none); // 탁 트인 바닥 (격자 옆 끝도 이어진 것으로 본다)
  assert.equal(M.weatherAt(g, 7, 6, opts(1)), M.WEATHER.none); // 속(빈 칸이 안 보임)
});

test('shouldNotGrimeCellJustBelowFlatTopWhenRadiusIsWide', () => {
  const g = M.solidGrid(30, 20, [{ x: 0, y: 10, w: 30, h: 10 }]);
  assert.equal(M.weatherAt(g, 15, 11, { r: 3, age: 1 }), M.WEATHER.none);
  assert.equal(M.weatherAt(g, 15, 10, { r: 3, age: 1 }), M.WEATHER.none);
});

test('shouldSettleSnowOnSkyFacingTopButNotUnderOverhangOrOnSide', () => {
  // 땅(y 8..9) 위에 지붕 판(x 4..8, y 3) — 판 밑 땅은 하늘이 안 보인다
  const g = M.solidGrid(14, 10, [{ x: 0, y: 8, w: 14, h: 2 }, { x: 4, y: 3, w: 5, h: 1 }]);
  assert.equal(M.snowAt(g, 11, 8), 1); // 탁 트인 땅 윗면
  assert.equal(M.snowAt(g, 6, 3), 1); // 지붕 판 윗면
  assert.equal(M.snowAt(g, 6, 8), 0); // 지붕 밑 땅
  assert.equal(M.snowAt(g, 6, 9), 0); // 윗면이 아닌 칸
});

test('shouldShedSnowFromSlopeSteeperThanLimit', () => {
  // 왼쪽은 2칸마다 1칸 오르는 완만한 비탈, 오른쪽은 1칸마다 2칸 오르는 가파른 비탈
  const rects = [];
  for (let x = 0; x < 8; x++) rects.push({ x, y: 12 - Math.floor(x / 2), w: 1, h: 8 });
  for (let x = 8; x < 14; x++) rects.push({ x, y: 9 - (x - 8) * 2 + 1, w: 1, h: 20 });
  const g = M.solidGrid(16, 20, rects);
  const topY = (x) => { let y = 0; while (!M.solidAt(g, x, y)) y++; return y; };
  assert.equal(M.snowAt(g, 4, topY(4), { maxSlope: 1 }), 1);
  assert.equal(M.snowAt(g, 11, topY(11), { maxSlope: 1 }), 0);
});

test('shouldFillCrevicesBeforeStoneTopsWhenHeightBlending', () => {
  const crevice = 0.1, top = 0.9;
  assert.equal(M.layerWeight(crevice, 0.4, { mode: 'height' }), 1);
  assert.equal(M.layerWeight(top, 0.4, { mode: 'height' }), 0);
  // 선형 블렌딩은 높이와 상관없이 같은 비율
  assert.equal(M.layerWeight(crevice, 0.4, { mode: 'linear' }), 0.4);
  assert.equal(M.layerWeight(top, 0.4, { mode: 'linear' }), 0.4);
});

test('shouldMakeStoneEdgesLowerThanStoneCentresInCobbleHeightMap', () => {
  const m = M.cobbleHeights(64, 32, 8, 4);
  assert.equal(m.h.length, 64 * 32);
  // 각 칸의 돌 중심(가장 높은 텍셀)은 높고, 가장 낮은 텍셀은 틈이다
  const max = Math.max(...m.h), min = Math.min(...m.h);
  assert.ok(max > 0.8 && min < 0.1, `${min}..${max}`);
  // 돌 중심점의 높이는 높다
  const c = m.centers[5];
  assert.ok(m.h[Math.round(c.y) * 64 + Math.round(c.x)] > 0.6);
});

test('shouldComputeTexelsPerMeterFromResolutionAndWorldSize', () => {
  assert.equal(M.texelDensity(256, 4), 64);
  assert.equal(M.texelDensity(32, 4), 8);
});

test('shouldSizeTexturesSoEveryObjectHasTargetDensity', () => {
  const sizes = [1, 2.5, 4].map((m) => M.textureSizeFor(m, 32));
  assert.deepEqual(sizes, [32, 80, 128]);
  assert.deepEqual(sizes.map((px, i) => M.texelDensity(px, [1, 2.5, 4][i])), [32, 32, 32]);
});

test('shouldPoolWaterInDipWhenSettled', () => {
  // 땅 높이(클수록 높다): 가운데가 3칸 움푹 팬 지형
  const ground = [5, 5, 5, 4, 3, 2, 2, 3, 4, 5, 5, 5];
  const water = ground.map(() => 0.5); // 고르게 비가 옴 (합 6)
  M.settleWater(ground, water, 200);
  const total = water.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(total - 6) < 1e-6); // 물은 사라지지 않는다
  assert.ok(water[5] > 1.9, `dip ${water[5]}`); // 웅덩이가 깊어진다
  assert.ok(water[0] < 0.2, `rim ${water[0]}`); // 높은 곳은 거의 마른다
});

test('shouldDarkenColourAndAddGlossWhenSurfaceIsWet', () => {
  const dry = M.wetLook([200, 160, 120], 0);
  const wet = M.wetLook([200, 160, 120], 1);
  assert.deepEqual(dry, { color: [200, 160, 120], gloss: 0 });
  assert.ok(wet.color.every((v, i) => v < [200, 160, 120][i] * 0.75));
  assert.ok(wet.gloss > 0.5);
});

test('shouldFadeDetailMapInOnlyWhenCameraIsClose', () => {
  assert.equal(M.detailWeight(1, { far: 1.5, near: 4 }), 0); // 멀리: 디테일 끔 (번쩍임 방지)
  assert.equal(M.detailWeight(8, { far: 1.5, near: 4 }), 1); // 가까이: 디테일 전부
  const mid = M.detailWeight(2.75, { far: 1.5, near: 4 });
  assert.ok(mid > 0.4 && mid < 0.6);
});

test('shouldAddDetailContrastWithoutShiftingAverageBrightness', () => {
  const base = 0.6, d = [0.2, 0.8, 0.35, 0.65]; // 디테일 평균 0.5
  const out = d.map((v) => M.applyDetail(base, v, 1));
  const avg = out.reduce((a, b) => a + b, 0) / out.length;
  assert.ok(Math.abs(avg - base) < 1e-9);
  assert.ok(Math.max(...out) - Math.min(...out) > 0.2); // 자잘한 명암이 생김
  assert.equal(M.applyDetail(base, 0.2, 0), base); // 비중 0이면 그대로
});

test('shouldWeightSideProjectionOnSteepWallWhenTriplanar', () => {
  const flat = M.triplanarWeights(0, -1);
  assert.deepEqual(flat, { top: 1, side: 0 });
  const wall = M.triplanarWeights(1, 0);
  assert.deepEqual(wall, { top: 0, side: 1 });
  const slope = M.triplanarWeights(Math.SQRT1_2, -Math.SQRT1_2);
  assert.ok(Math.abs(slope.top - 0.5) < 1e-9 && Math.abs(slope.top + slope.side - 1) < 1e-9);
  // 날카로움을 올리면 섞이는 구간이 좁아진다
  const n = { x: Math.sin(0.35), y: -Math.cos(0.35) };
  assert.ok(M.triplanarWeights(n.x, n.y, 4).top > M.triplanarWeights(n.x, n.y, 1).top);
});

test('shouldAddVerticesWhenTessellationLevelRises', () => {
  const v4 = M.tessellate(0, 100, 4), v16 = M.tessellate(0, 100, 16);
  assert.equal(v4.length, 5);
  assert.equal(v16.length, 17);
  assert.deepEqual(v4.map((p) => p.x), [0, 25, 50, 75, 100]);
});

test('shouldCatchNarrowBumpOnlyWhenTessellatedFinelyEnough', () => {
  // 폭 6px 돌기 (x 37~43, 높이 10). 정점 사이 간격이 넓으면 정점이 돌기를 건너뛴다.
  const h = (x) => (Math.abs(x - 40) < 3 ? 10 : 0);
  const coarse = M.displace(M.tessellate(0, 100, 4), h);
  const fine = M.displace(M.tessellate(0, 100, 50), h);
  assert.equal(Math.max(...coarse.map((p) => p.y)), 0);
  assert.equal(Math.max(...fine.map((p) => p.y)), 10);
  assert.equal(M.surfaceY(fine, 40), 10); // 정점 사이도 선형으로 이어진 실제 높이
});

test('shouldRequestOnlyPagesOverlappingViewport', () => {
  // 페이지 10px, 8x4 페이지. 뷰 (15,5)-(35,14)는 열 1~3, 행 0~1
  const pages = M.visiblePages({ x: 15, y: 5, w: 20, h: 9 }, 10, 8, 4);
  assert.deepEqual(pages, [1, 2, 3, 9, 10, 11]);
});

test('shouldEvictLeastRecentlyUsedPageWhenCacheIsFull', () => {
  const cache = M.createPageCache(3);
  assert.deepEqual(M.requestPages(cache, [1, 2], 0).loaded, [1, 2]);
  assert.deepEqual(M.requestPages(cache, [2, 3], 1).loaded, [3]); // 2는 이미 있음
  const r = M.requestPages(cache, [3, 4], 2); // 가득 참 → 가장 오래 안 쓴 1을 내보냄
  assert.deepEqual(r.loaded, [4]);
  assert.deepEqual(r.evicted, [1]);
  assert.deepEqual([...cache.pages.keys()].sort(), [2, 3, 4]);
});

test('shouldSeeOnlySurfaceFacingCameraWhenScanning', () => {
  const circle = (x, y) => Math.hypot(x, y) - 10; // 원점 중심 반지름 10
  const cam = { x: -40, y: 0 };
  assert.equal(M.seenFrom(circle, cam, { x: -10, y: 0 }), true); // 카메라 쪽 면
  assert.equal(M.seenFrom(circle, cam, { x: 10, y: 0 }), false); // 반대쪽 면은 바위에 가려짐
  assert.equal(M.seenFrom(circle, cam, { x: -5, y: -8.66 }), true); // 비스듬히 보이는 윗면
  assert.equal(M.seenFrom(circle, cam, { x: 0, y: -10 }), false); // 정수리는 접선 너머라 안 보임
});

test('shouldHideFacingSurfaceBehindAnotherPartOfRock', () => {
  // 두 덩어리 바위: 오른쪽 덩어리의 왼쪽 면은 카메라를 보지만 왼쪽 덩어리에 가려진다
  const rock = (x, y) => Math.min(Math.hypot(x + 20, y) - 8, Math.hypot(x - 20, y) - 8);
  const cam = { x: -60, y: 0 };
  assert.equal(M.seenFrom(rock, cam, { x: 12, y: 0 }), false);
  assert.equal(M.seenFrom(rock, { x: 0, y: -40 }, { x: 20, y: -8 }), true); // 위 카메라는 본다
});
