import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../src/core/cam-a.js';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);

// 톤 매핑: 같은 HDR 값을 클램프와 ACES 근사(Narkowicz 2015)로 비교한다.
test('shouldKeepHdrValuesAboveOneDistinctWithAcesWhereClampFlattensThem', () => {
  near(K.aces(0), 0);
  assert.ok(K.aces(1) < 1, '1.0도 1 미만으로 눌린다');
  for (let x = 0.1; x < 8; x *= 1.5) assert.ok(K.aces(x * 1.5) > K.aces(x), '단조 증가');
  assert.ok(K.aces(1000) <= 1 && K.aces(1000) > 0.99, '아주 큰 값은 1로 수렴');
  // 클램프는 2, 4, 8을 전부 1로 만들지만 ACES는 셋을 구분한다
  assert.deepEqual([2, 4, 8].map(K.clamp01), [1, 1, 1]);
  const a = [2, 4, 8].map(K.aces);
  assert.ok(a[0] < a[1] && a[1] < a[2] && a[2] < 1);
});

test('shouldRoundTripSrgbAndLinear', () => {
  for (const c of [0, 0.02, 0.2, 0.5, 0.9, 1]) near(K.linearToSrgb(K.srgbToLinear(c)), c, 1e-9);
  near(K.srgbToLinear(0.5), 0.214, 1e-3); // 화면값 0.5는 선형 약 21%
});

// 노출/눈 적응
test('shouldMeterLogAverageLuminanceAsGeometricMean', () => {
  near(K.logAverage([0.1, 10]), 1, 1e-3); // 산술 평균(5.05)이 아니라 기하 평균
  near(K.logAverage([0.5, 0.5, 0.5]), 0.5, 1e-3);
});

test('shouldMoveExposureGraduallyTowardMeteredTargetWithoutOvershoot', () => {
  // 평균 밝기 0.02인 동굴 → 목표 노출 EV = log2(0.18 / 0.02) ≈ +3.17
  const target = K.targetEv(0.02);
  near(target, Math.log2(0.18 / 0.02), 1e-9);
  let ev = 0;
  const first = K.adaptEv(ev, target, 1 / 60, 0.5);
  assert.ok(first > 0 && first < target * 0.1, '한 프레임에는 조금만 따라간다');
  const trail = [];
  for (let f = 0; f < 120; f++) { ev = K.adaptEv(ev, target, 1 / 60, 0.5); trail.push(ev); }
  assert.ok(trail.every((v, i) => v <= target && (i === 0 || v >= trail[i - 1])), '넘치지 않고 단조 접근');
  assert.ok(target - ev < 0.1 * target, '2초 뒤에는 거의 도달');
  near(K.adaptEv(1, 1, 1 / 60, 0.5), 1);
});

// 컬러 그레이딩/LUT: size³ 격자에 보정 결과를 저장하고, 격자 사이는 삼선형 보간으로 읽는다.
test('shouldReturnInputColorFromIdentityLut', () => {
  const lut = K.makeLut(8, (r, g, b) => [r, g, b]);
  assert.equal(lut.data.length, 8 * 8 * 8 * 3);
  for (const c of [[0, 0, 0], [1, 1, 1], [0.3, 0.6, 0.9], [0.05, 0.95, 0.5]]) {
    K.sampleLut(lut, ...c).forEach((v, i) => near(v, c[i], 1e-6)); // 표는 Float32
  }
});

test('shouldInterpolateTrilinearlyBetweenLatticePointsOfGradingLut', () => {
  // 격자점에서만 계산한 보정을 격자 사이에서도 읽을 수 있다: 선형 보정은 정확히, 곡선 보정은 근사로
  const warm = (r, g, b) => [r * 1.1 + 0.02, g, b * 0.8];
  const lut = K.makeLut(5, warm);
  const out = K.sampleLut(lut, 0.33, 0.61, 0.87); // 격자(0, .25, .5, .75, 1) 사이
  warm(0.33, 0.61, 0.87).forEach((v, i) => near(out[i], v, 1e-6));
  const curve = (r, g, b) => [r * r, g * g, b * b];
  const c = K.sampleLut(K.makeLut(5, curve), 0.6, 0.6, 0.6);
  assert.ok(c[0] > 0.36 && c[0] < 0.38, `격자 사이는 선분 보간: ${c[0]}`); // 0.5²와 0.75² 사이 직선 위 0.375
});

// 화이트 밸런스: 흰 종이가 찍힌 색으로 채널별 게인을 정하면 그 조명 아래 흰색·회색이 중성이 된다.
test('shouldMakeWhitePaperNeutralUnderTungstenLightWithGains', () => {
  const tungsten = [1.0, 0.71, 0.42]; // 백열등 빛의 색 (선형)
  const paper = tungsten.map((c) => c * 0.8); // 반사율 80% 흰 종이가 찍힌 값
  const gains = K.whiteBalanceGains(paper);
  near(gains[1], 1); // 초록 기준
  const fixedPaper = K.applyGains(paper, gains);
  near(fixedPaper[0], fixedPaper[1]); near(fixedPaper[2], fixedPaper[1]);
  const grey = K.applyGains(tungsten.map((c) => c * 0.2), gains); // 같은 조명 아래 회색 벽
  near(grey[0], grey[1]); near(grey[2], grey[1]);
  // 원래 빨간 물체는 보정 뒤에도 빨갛다 (색이 사라지지 않는다)
  const red = K.applyGains([0.8 * tungsten[0], 0.1 * tungsten[1], 0.1 * tungsten[2]], gains);
  assert.ok(red[0] > 4 * red[1]);
});

// 물리 카메라: EV100 = log2(N² / t × 100 / ISO). 노출 배수 = 1 / (1.2 × 2^EV100)
test('shouldKeepSameEv100WhenStopsAreTradedBetweenApertureShutterAndIso', () => {
  const a = K.ev100(2, 1 / 250, 100); // 조리개 개방
  const b = K.ev100(8, 1 / 16, 100); // 조리개 4스톱 조이고 셔터 4스톱 길게
  const c = K.ev100(8, 1 / 250, 1600); // 조리개 4스톱 조이고 ISO 4스톱 올림
  near(a, Math.log2(4 * 250), 1e-9);
  near(b, Math.log2(64 * 16), 1e-9);
  near(a, c, 1e-9);
  assert.ok(Math.abs(a - b) < 0.05, '1/16초는 1/15.6초의 반올림이라 0.05스톱 이내');
  // ISO를 두 배로 올리면 한 스톱 밝아진다(노출 배수 ×2)
  near(K.exposureFromEv100(K.ev100(4, 1 / 60, 200)) / K.exposureFromEv100(K.ev100(4, 1 / 60, 100)), 2, 1e-9);
  near(K.exposureFromEv100(0), 1 / 1.2, 1e-9);
});

// 피사계 심도: 얇은 렌즈 근사 CoC ∝ (1/N) × |1/초점거리 − 1/깊이|
test('shouldGiveZeroBlurAtFocusDepthAndGrowWithDistanceAndOpenAperture', () => {
  const k = 40;
  near(K.cocRadius(10, 10, 2, k), 0);
  assert.ok(K.cocRadius(40, 10, 2, k) > K.cocRadius(20, 10, 2, k), '초점보다 멀수록 더 흐림');
  assert.ok(K.cocRadius(3, 10, 2, k) > K.cocRadius(40, 10, 2, k), '가까운 전경은 1/깊이가 커서 더 흐림');
  near(K.cocRadius(40, 10, 2, k) / K.cocRadius(40, 10, 4, k), 2, 1e-9); // 조리개를 한 단계(×2) 조이면 반
  near(K.cocRadius(40, 10, 2, k), (k / 2) * (1 / 10 - 1 / 40), 1e-9);
});

test('shouldSpreadPointLightIntoFlatDiskOfCocRadiusForBokeh', () => {
  const w = 41, h = 41, src = new Float32Array(w * h);
  src[20 * w + 20] = 1;
  const out = K.diskBlur(src, w, h, 1, 5);
  const lit = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (out[y * w + x] > 1e-9) lit.push([x - 20, y - 20, out[y * w + x]]);
  near(lit.reduce((a, p) => a + p[2], 0), 1, 1e-6); // 빛의 양은 그대로
  assert.ok(lit.every(([dx, dy]) => dx * dx + dy * dy <= 25), '반경 5 원 밖은 0');
  assert.ok(lit.some(([dx, dy]) => dx * dx + dy * dy >= 16), '가장자리까지 퍼진다');
  const v = lit.map((p) => p[2]);
  near(Math.max(...v), Math.min(...v), 1e-9); // 가우시안이 아니라 평평한 원판 = 보케
  assert.equal(lit.length, 81); // 반경 5 원 안 픽셀 수
});

// 모션 블러: 셔터가 열린 동안의 서브프레임 n장을 실제로 그려 평균한다.
test('shouldSmearMovingPixelIntoStreakAlongVelocityConservingEnergy', () => {
  const times = K.shutterTimes(6, 0.5); // 180° 셔터: 프레임의 절반 동안 열림, 가운데 기준
  near(times.reduce((a, t) => a + t, 0), 0, 1e-9);
  near(Math.max(...times) - Math.min(...times), 0.5 * 5 / 6, 1e-9);
  const v = 12, x0 = 50.25;
  const frames = times.map((t) => { const row = new Float32Array(100); row[Math.round(x0 + v * t)] = 1; return row; });
  const row = K.accumulate(frames);
  const lit = [...row.keys()].filter((i) => row[i] > 0);
  near(row.reduce((a, b) => a + b, 0), 1, 1e-6); // 밝기 총량은 그대로
  assert.deepEqual(lit, [48, 49, 50, 51, 52, 53]); // 속도 방향으로 6px 꼬리
  assert.ok(lit.every((i) => Math.abs(row[i] - 1 / 6) < 1e-6));
  // 멈춘 물체는 n장이 같은 자리에 겹쳐 그대로 선명하다
  const still = K.accumulate(times.map(() => { const r = new Float32Array(10); r[3] = 1; return r; }));
  near(still[3], 1, 1e-6);
});

// 블룸: 밝은 부분 추출(문턱) → 흐림 → 원본에 더하기. buf는 RGB 3채널 선형 HDR.
test('shouldKeepOnlyLightAboveThresholdInBrightPass', () => {
  const buf = Float32Array.from([0.5, 0.5, 0.5, 3, 3, 3, 4, 2, 0]);
  const bp = K.brightPass(buf, 1);
  assert.deepEqual([...bp.slice(0, 3)], [0, 0, 0]);
  [2, 2, 2].forEach((v, i) => near(bp[3 + i], v, 1e-6)); // 문턱만큼 빼고 남은 빛
  assert.ok(bp[6] > bp[7] && bp[8] === 0, '색 비율은 유지');
});

test('shouldAddGlowAroundBrightLightButNotAroundDimPixel', () => {
  const w = 60, h = 20, buf = new Float32Array(w * h * 3);
  const set = (x, y, v) => { for (let c = 0; c < 3; c++) buf[(y * w + x) * 3 + c] = v; };
  set(10, 10, 20); // 밝은 등불
  set(45, 10, 0.8); // 흐린 흰 점 (문턱 아래)
  const out = K.bloom(buf, w, h, { threshold: 1, radius: 3, intensity: 1 });
  const at = (x, y) => out[(y * w + x) * 3];
  assert.ok(at(13, 10) > 0.05, '등불 옆 3px에 빛이 번진다');
  assert.ok(at(10, 13) > 0.05, '세로로도 번진다');
  near(at(25, 10), 0, 1e-9); // 멀리는 번지지 않는다
  near(at(46, 10), 0, 1e-9); // 흐린 점 옆은 그대로 0
  near(at(45, 10), 0.8, 1e-6); // 흐린 점 자체도 그대로
  assert.ok(at(10, 10) > 20 * 0.5, '원래 빛은 남는다');
});

// 렌즈 플레어: 화면에서 문턱을 넘는 픽셀로 광원 위치·보이는 양을 재고, 고스트를 광원–중심 직선 위 반대편에 둔다.
test('shouldFindBrightSourceCentroidAndCountOnlyUnoccludedPixels', () => {
  const w = 40, h = 30, lum = new Float32Array(w * h).fill(0.3);
  for (let y = 4; y <= 6; y++) for (let x = 9; x <= 11; x++) lum[y * w + x] = 20; // 3×3 태양
  const s = K.findBrightSource(lum, w, h, 5);
  assert.equal(s.count, 9);
  near(s.x, 10); near(s.y, 5);
  for (let x = 9; x <= 11; x++) lum[4 * w + x] = 0.1; // 위쪽 한 줄이 나무에 가려짐
  assert.equal(K.findBrightSource(lum, w, h, 5).count, 6);
  assert.equal(K.findBrightSource(new Float32Array(w * h), w, h, 5).count, 0);
});

test('shouldPlaceGhostsOnLineThroughCenterOppositeToLight', () => {
  const light = { x: 60, y: 30 }, center = { x: 160, y: 90 };
  const ghosts = K.flareGhosts(light, center, [-0.5, -1, 0.4]);
  for (const g of ghosts) {
    const cross = (g.x - center.x) * (light.y - center.y) - (g.y - center.y) * (light.x - center.x);
    near(cross, 0, 1e-9); // 같은 직선 위
  }
  near(ghosts[1].x, 260); near(ghosts[1].y, 150); // k=-1: 중심에 대해 광원과 정반대(점대칭)
  assert.ok(ghosts[0].x > center.x && ghosts[2].x < center.x, '음수 k는 반대편, 양수 k는 광원 쪽');
  // 광원이 화면 한가운데로 오면 고스트가 전부 중심에 모인다
  for (const g of K.flareGhosts(center, center, [-0.5, -1])) { near(g.x, 160); near(g.y, 90); }
});
