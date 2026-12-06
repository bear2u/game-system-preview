import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/core/refl.js';

// 수면 y=64, 화면 위 끝 y=0. 반사 픽셀 줄 y는 화면의 2*64-1-y 줄을 읽는다 (수면 바로 아래 줄 64 → 바로 위 줄 63).
const W = { waterY: 64, top: 0 };

test('shouldMissWhenMirroredSampleIsAboveScreenTop', () => {
  assert.equal(R.ssrSample(64, W), 63);
  assert.equal(R.ssrSample(127, W), 0);
  assert.equal(R.ssrSample(128, W), null);
});

test('shouldCountRowsBelowDoubleWaterLineAsFailedPixels', () => {
  // 반사 영역 64..179 (116줄) 중 128..179 (52줄)는 화면 위 밖을 읽는다.
  const r = R.ssrFailFraction({ ...W, height: 180 });
  assert.equal(r.total, 116);
  assert.equal(r.failed, 52);
  assert.ok(Math.abs(r.fraction - 52 / 116) < 1e-9);
});

test('shouldCutReflectionOfObjectByHeightAboveScreenTop', () => {
  // 탑: y -30..64 (94px) → 화면 안 64px만 비치고 30px 잘림
  const tower = R.ssrCoverage({ y: -30, h: 94 }, W);
  assert.equal(tower.cut, 30);
  assert.ok(Math.abs(tower.fraction - 64 / 94) < 1e-9);
  // 화면 위로 완전히 나간 보석은 반사가 0%
  assert.equal(R.ssrCoverage({ y: -20, h: 12 }, W).fraction, 0);
  // 화면 안 물체는 100%
  assert.equal(R.ssrCoverage({ y: 20, h: 30 }, W).fraction, 1);
});

test('shouldBlurReflectionMoreWhenRougherAndFartherFromSurface', () => {
  assert.equal(R.glossyRadius(0, 80), 0);
  assert.ok(R.glossyRadius(0.6, 80) > R.glossyRadius(0.3, 80));
  assert.ok(R.glossyRadius(0.3, 80) > R.glossyRadius(0.3, 10));
  assert.equal(R.glossyRadius(0.3, 0), 0);
});

// 방 단면 0..200 × 0..100, 프로브는 방 가운데 (100, 50)
const ROOM = { x0: 0, y0: 0, x1: 200, y1: 100 };
const PROBE = { x: 100, y: 50 };

test('shouldReturnWallPointWhereRayLeavesRoomBox', () => {
  const hit = R.rayBoxExit({ x: 100, y: 50 }, { x: 1, y: -1 }, ROOM);
  assert.ok(Math.abs(hit.x - 150) < 1e-9 && Math.abs(hit.y - 0) < 1e-9);
});

test('shouldMatchTrueWallPointOnlyWhenProbeIsBoxProjected', () => {
  const floorPoint = { x: 20, y: 100 }, dir = { x: 1, y: -1 };
  const truth = R.rayBoxExit(floorPoint, dir, ROOM); // (120, 0)
  const plain = R.probeLookup(floorPoint, dir, ROOM, PROBE, { boxProjection: false });
  const boxed = R.probeLookup(floorPoint, dir, ROOM, PROBE, { boxProjection: true });
  assert.ok(Math.hypot(plain.x - truth.x, plain.y - truth.y) > 20);
  assert.ok(Math.hypot(boxed.x - truth.x, boxed.y - truth.y) < 1e-6);
  // 프로브 자리에서는 보정 전후가 같다
  const atProbe = R.probeLookup(PROBE, dir, ROOM, PROBE, { boxProjection: false });
  assert.ok(Math.hypot(atProbe.x - R.rayBoxExit(PROBE, dir, ROOM).x, atProbe.y) < 1e-6);
});

// 화면은 y 50..172, 그 위는 화면 밖 세계. 탑 꼭대기만 화면 위로 솟아 있다.
const SCREEN = { x0: 0, y0: 50, x1: 320, y1: 172 };
const TOWER = { x: 200, y: 10, w: 30, h: 110, name: 'tower' };

test('shouldHitOffscreenPartOfObjectWhenTracingRaysInWorld', () => {
  // 수면 (150,120)에서 오른쪽 위로: x=200에 닿을 때 y=20 (화면 위 밖)
  const r = R.traceReflection({ x: 150, y: 120 }, { x: 0.5, y: -1 }, [TOWER]);
  assert.equal(r.hit, TOWER);
  assert.ok(Math.abs(r.point.y - 20) < 1e-9);
});

test('shouldFailWhenScreenSpaceRayLeavesScreenBeforeHit', () => {
  const ssr = R.traceReflection({ x: 150, y: 120 }, { x: 0.5, y: -1 }, [TOWER], { screen: SCREEN });
  assert.equal(ssr.hit, null);
  assert.equal(ssr.offscreen, true);
  // 화면 안에서 닿는 광선은 SSR도 맞춘다
  const near = R.traceReflection({ x: 180, y: 120 }, { x: 0.5, y: -1 }, [TOWER], { screen: SCREEN });
  assert.equal(near.hit, TOWER);
});

test('shouldPickSsrThenRayTraceThenProbeForReflectionPixel', () => {
  const opt = { ...W, rtMax: 100 };
  assert.equal(R.hybridSource(80, true, opt), 'ssr');
  assert.equal(R.hybridSource(80, false, opt), 'ssr');
  // 화면 위 밖을 읽어야 하는 줄: 물체가 있고 광선 길이가 rtMax 안이면 레이 트레이싱
  assert.equal(R.hybridSource(140, true, opt), 'rt');
  // 물체가 없으면(하늘) 또는 너무 멀면 프로브
  assert.equal(R.hybridSource(140, false, opt), 'probe');
  assert.equal(R.hybridSource(175, true, opt), 'probe');
});

test('shouldReportShareOfPixelsServedByEachSource', () => {
  const s = R.hybridShares(['ssr', 'ssr', 'rt', 'probe', 'ssr', 'probe', 'ssr', 'ssr']);
  assert.deepEqual(s, { ssr: 5 / 8, rt: 1 / 8, probe: 2 / 8, failed: 3 / 8 });
});
