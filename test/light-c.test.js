import { test } from 'node:test';
import assert from 'node:assert/strict';
import { areaVisibility, floorShadow, tileLights, shadeLights, refract2, causticFloor, emissiveLight, probeBlend, iblDiffuse, iesCandela, iesIlluminance, meterEV, exposeLux } from '../src/core/light-c.js';

// 면광원: 천장 y=20의 광원, y=80의 가림판(x 140~180), 바닥 y=140
const plank = { x0: 140, x1: 180, y: 80 };

test('shouldReturnFractionOfAreaLightVisibleFromFloorPoint', () => {
  const point = { x: 160, y: 20, w: 0 };
  assert.equal(areaVisibility(point, plank, 160, 140), 0);
  assert.equal(areaVisibility(point, plank, 40, 140), 1);
  const wide = { x: 160, y: 20, w: 80 };
  // 바닥 x=200에서 광원(x 120~200)을 보면 가림판이 x 80~160 구간을 가린다 → 80 중 40
  assert.ok(Math.abs(areaVisibility(wide, plank, 200, 140) - 0.5) < 1e-9);
  assert.equal(areaVisibility(wide, plank, 160, 140), 0);
});

test('shouldMeasurePenumbraWidthMatchingSimilarTriangles', () => {
  // 반그림자 폭 = 광원 폭 × (가림판~바닥) ÷ (광원~가림판) = 30 × 60 ÷ 60 = 30
  const wide = floorShadow({ x: 160, y: 20, w: 30 }, plank, 140, 0, 320);
  assert.ok(Math.abs(wide.penumbra - 30) <= 1, `반그림자 ${wide.penumbra}`);
  const point = floorShadow({ x: 160, y: 20, w: 0 }, plank, 140, 0, 320);
  assert.equal(point.penumbra, 0);
  // 가림판을 광원 쪽으로 올리면(y 50) 넓어진다: 30 × 90 ÷ 30 = 90
  const high = floorShadow({ x: 160, y: 20, w: 30 }, { ...plank, y: 50 }, 140, 0, 320);
  assert.ok(Math.abs(high.penumbra - 90) <= 1, `반그림자 ${high.penumbra}`);
});

test('shouldMeasureOneEdgePenumbraEvenWhenOtherEdgeLeavesTheRange', () => {
  // 데모 기하: 판이 높아 왼쪽 반그림자가 x<0으로 잘려도 오른쪽 가장자리 폭 60 × 84 ÷ 32 = 157.5를 잰다
  const r = floorShadow({ x: 160, y: 30, w: 60 }, { x0: 112, x1: 162, y: 62 }, 146, 0, 320);
  assert.ok(Math.abs(r.penumbra - 157.5) <= 1, `반그림자 ${r.penumbra}`);
});

test('shouldListOnlyLightsWhoseRadiusTouchesTile', () => {
  // 화면 40×20, 타일 10 → 4×2 타일. 첫 타일은 x 0~10, y 0~10
  const lights = [
    { x: 5, y: 5, r: 3 },     // 0: 타일 안
    { x: 14, y: 5, r: 5 },    // 1: 중심은 옆 타일이지만 원이 첫 타일에 걸침
    { x: 13, y: 13, r: 3.5 }, // 2: 모서리(10,10)까지 거리 4.24 > 3.5 → 걸치지 않음
    { x: 35, y: 15, r: 2 },   // 3: 멀리
  ];
  const t = tileLights(lights, 40, 20, 10);
  assert.equal(t.cols, 4); assert.equal(t.rows, 2);
  assert.deepEqual(t.lists[0], [0, 1]);
  assert.deepEqual(t.lists[t.cols + 3], [3]);
});

test('shouldMatchBruteForceBrightnessWithFewerEvaluationsWhenUsingTiles', () => {
  const lights = [{ x: 6, y: 4, r: 6, c: [1, 0.5, 0.2] }, { x: 30, y: 12, r: 8, c: [0.2, 0.6, 1] }, { x: 20, y: 18, r: 4, c: [1, 1, 1] }];
  const brute = shadeLights(lights, 40, 20, null);
  const tiled = shadeLights(lights, 40, 20, tileLights(lights, 40, 20, 10));
  assert.deepEqual(Array.from(tiled.img), Array.from(brute.img));
  assert.equal(brute.evals, 40 * 20 * 3); // 픽셀마다 빛 3개 전부
  assert.ok(tiled.evals < brute.evals / 2, `타일 ${tiled.evals} / 전부 ${brute.evals}`);
});

test('shouldBendRayTowardNormalWhenEnteringWater', () => {
  // 공기 → 물(1.33). 법선(위쪽 (0,-1))과 30° 기울어 들어온 빛은 sin 값이 1.33배 작아진다
  const d = [Math.sin(Math.PI / 6), Math.cos(Math.PI / 6)];
  const t = refract2(d, [0, -1], 1 / 1.33);
  assert.ok(Math.abs(Math.hypot(t[0], t[1]) - 1) < 1e-9);
  assert.ok(Math.abs(t[0] - 0.5 / 1.33) < 1e-9);
  assert.ok(t[1] > 0);
  // 수직으로 들어오면 꺾이지 않는다
  assert.deepEqual(refract2([0, 1], [0, -1], 1 / 1.33).map((v) => +v.toFixed(9)), [0, 1]);
});

test('shouldConcentrateRefractedRaysWhenWaterSurfaceIsCurved', () => {
  const opts = { x0: 0, x1: 200, rays: 2000, bins: 50, floorDepth: 60 };
  const flat = causticFloor(() => ({ y: 0, slope: 0 }), opts);
  // 진폭 6, 파수 0.1 → 물결 꼭대기의 초점 거리 약 1.33 / (0.33 × 6 × 0.1²) ≈ 67, 바닥 깊이 60 근처
  const wavy = causticFloor((x) => ({ y: 6 * Math.sin(x * 0.1), slope: 0.6 * Math.cos(x * 0.1) }), opts);
  const sum = (a) => a.reduce((p, v) => p + v, 0);
  assert.equal(sum(flat.bins), 2000); // 광선 수 보존 (수영장 양끝은 이어 붙임)
  assert.equal(sum(wavy.bins), 2000);
  assert.equal(Math.max(...flat.bins), Math.min(...flat.bins)); // 평평하면 바닥이 고르게 밝다
  assert.ok(wavy.peak > 2, `최대/평균 ${wavy.peak}`); // 물결이 렌즈처럼 빛을 모은다
});

test('shouldLightNearbyCellsWithEmitterColorAndFadeWithDistance', () => {
  // 20×5 빈 방, (2,2) 칸에 분홍 발광 표면
  const solid = new Uint8Array(20 * 5);
  const E = emissiveLight(solid, 20, 5, [{ x: 2, y: 2, c: [1, 0.2, 0.6] }], { range: 4 });
  const at = (x, y) => [0, 1, 2].map((k) => E[(y * 20 + x) * 3 + k]);
  const near = at(4, 2), far = at(15, 2);
  assert.ok(near[0] > near[2] && near[2] > near[1], `가까운 칸 색 ${near}`);
  assert.ok(far[0] < near[0] / 5, `먼 칸 ${far[0]} / 가까운 칸 ${near[0]}`);
});

test('shouldNotLightCellBehindWallFromEmitter', () => {
  const solid = new Uint8Array(20 * 5);
  for (let y = 0; y < 5; y++) solid[y * 20 + 8] = 1; // x=8 세로 벽
  const E = emissiveLight(solid, 20, 5, [{ x: 2, y: 2, c: [1, 0.5, 0.1] }], { range: 4 });
  assert.ok(E[(2 * 20 + 7) * 3] > 0.1); // 벽 바로 앞
  assert.ok(E[(2 * 20 + 8) * 3] > 0.1); // 벽 표면도 빛을 받는다
  assert.equal(E[(2 * 20 + 10) * 3], 0); // 벽 뒤
});

test('shouldBlendTwoNearestProbesWithWeightsSummingToOne', () => {
  const probes = [{ x: 0, c: [1, 0, 0] }, { x: 100, c: [0, 0, 1] }, { x: 200, c: [0, 1, 0] }];
  const b = probeBlend(probes, 130);
  assert.deepEqual(b.weights.map((w) => w.i), [1, 2]);
  assert.ok(Math.abs(b.weights[0].w - 0.7) < 1e-9 && Math.abs(b.weights[1].w - 0.3) < 1e-9);
  assert.ok(Math.abs(b.c[2] - 0.7) < 1e-9 && Math.abs(b.c[1] - 0.3) < 1e-9);
  assert.deepEqual(probeBlend(probes, -20).c, [1, 0, 0]); // 끝 밖은 가장 가까운 프로브 하나
});

test('shouldTintDiffuseIblTowardEnvironmentTheNormalFaces', () => {
  // 주변 16방향(화면 좌표, 아래가 +y): 위쪽 절반은 파란 하늘, 아래쪽 절반은 초록 땅
  const env = Array.from({ length: 16 }, (_, k) => (Math.sin((k + 0.5) / 16 * Math.PI * 2) < 0 ? [0.3, 0.5, 1] : [0.2, 0.6, 0.1]));
  const up = iblDiffuse(env, [0, -1]), down = iblDiffuse(env, [0, 1]), side = iblDiffuse(env, [1, 0]);
  assert.deepEqual(up.map((v) => +v.toFixed(6)), [0.3, 0.5, 1]); // 위를 보면 하늘만 보인다
  assert.deepEqual(down.map((v) => +v.toFixed(6)), [0.2, 0.6, 0.1]);
  assert.ok(Math.abs(side[2] - 0.55) < 1e-6); // 옆은 반반
});

// 배광표 예시: 각도(도) → 광도(cd). 실제 제품 값이 아니라 모양을 보이기 위한 예시다
const batwing = [[0, 300], [20, 500], [40, 900], [60, 200], [90, 0]];

test('shouldInterpolateCandelaBetweenProfileAngles', () => {
  assert.equal(iesCandela(batwing, 0), 300);
  assert.equal(iesCandela(batwing, 30), 700);
  assert.equal(iesCandela(batwing, 50), 550);
  assert.equal(iesCandela(batwing, 120), 0); // 표 밖은 마지막 값
  assert.equal(iesCandela(batwing, -30), 700); // 축 대칭
});

test('shouldComputeWallIlluminanceFromProfileAngleAndInverseSquare', () => {
  // 등은 (0,0)에서 아래(+y)를 향하고, 벽은 등에서 depth만큼 떨어진 평면이다.
  // 벽 점 (0,1), depth √3 → 등에서 거리 2, 축과 60°, 벽에 들어오는 각 cos = √3/2 → E = 200 × (√3/2) ÷ 4
  const e = iesIlluminance(batwing, { x: 0, y: 0, depth: Math.sqrt(3) }, 0, 1);
  assert.ok(Math.abs(e - 25 * Math.sqrt(3)) < 1e-9, `E ${e}`);
  // 같은 방향으로 두 배 멀면(벽 점 (0,2), depth 2√3) 1/4
  const far = iesIlluminance(batwing, { x: 0, y: 0, depth: 2 * Math.sqrt(3) }, 0, 2);
  assert.ok(Math.abs(far - e / 4) < 1e-9);
});

test('shouldMapMeteredIlluminanceToMiddleGrey', () => {
  // 노출계(입사광, ISO 100)로 잰 EV로 찍으면 그 조도는 중간 회색 0.18이 된다
  for (const lux of [0.3, 300, 100000]) assert.ok(Math.abs(exposeLux(lux, meterEV(lux)) - 0.18) < 1e-9);
  assert.ok(meterEV(100000) > 15 && meterEV(100000) < 16);
});

test('shouldKeepSunToLampRatioWhenExposureChanges', () => {
  // 노출을 바꿔도 해:실내 등 밝기 비율은 그대로다 (잘리기 전 선형 값)
  for (const ev of [7, 11, 15]) assert.ok(Math.abs(exposeLux(100000, ev) / exposeLux(300, ev) - 100000 / 300) < 1e-6);
});
