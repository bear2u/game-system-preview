import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/core/mat-a.js';

const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg ?? ''} ${a} != ${b} (±${eps})`);

// ---------- 프레넬 ----------
test('shouldReturnF0AtNormalIncidenceAndNearOneAtGrazing', () => {
  near(M.fresnel(1, 0.04), 0.04, 1e-9, '정면');
  assert.ok(M.fresnel(0.02, 0.04) > 0.9, '거의 90도');
  assert.ok(M.fresnel(0.5, 0.04) < M.fresnel(0.2, 0.04), '비스듬할수록 강해진다');
});

// ---------- 노멀 매핑 ----------
// 높이 지도: 가운데 세로 줄이 솟은 3x3
const ridge = { w: 3, h: 3, at: (x, y) => (x === 1 ? 1 : 0) };
test('shouldTiltNormalAwayFromHigherNeighbor', () => {
  const left = M.normalFromHeight(ridge, 0, 1, 1); // 오른쪽 이웃이 높다 → 왼쪽을 본다
  const right = M.normalFromHeight(ridge, 2, 1, 1);
  assert.ok(left[0] < -0.1, `왼쪽 비탈 nx=${left[0]}`);
  assert.ok(right[0] > 0.1, `오른쪽 비탈 nx=${right[0]}`);
  near(Math.hypot(...left), 1, 1e-9, '단위 벡터');
});

test('shouldLightBrickEdgeFacingLightBrighterOnlyWithNormalMap', () => {
  const hm = M.brickWall(48, 16);
  // 첫 줄 두 번째 벽돌(x 16~31)의 왼쪽/오른쪽 비탈, 빛은 벽 왼쪽 앞
  const y = 4, xl = 17, xr = 30, light = [-20, -4, 12];
  const shade = (x, n) => M.pointDiffuse(n, [x, -y, 0], light);
  const flat = [0, 0, 1];
  const onL = shade(xl, M.normalFromHeight(hm, xl, y, 2)), onR = shade(xr, M.normalFromHeight(hm, xr, y, 2));
  const offL = shade(xl, flat), offR = shade(xr, flat);
  // 평평하면 두 점 차이는 거리 때문뿐이다. 노멀 맵이면 비탈 방향 때문에 차이가 훨씬 커진다.
  assert.ok(onL / onR > 2 * (offL / offR), `노멀 맵 ${onL}/${onR}, 평평 ${offL}/${offR}`);
});

// ---------- GGX / 마이크로패싯 ----------
// 반구 적분 ∫ f(θ) sinθ dθ dφ (φ 대칭)
const hemi = (f, n = 4000) => { let s = 0; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * Math.PI / 2; s += f(t) * Math.sin(t); } return s * (Math.PI / 2 / n) * 2 * Math.PI; };
test('shouldCoverSurfaceExactlyOnceWithGgxMicrofacetNormals', () => {
  // 작은 거울 조각들의 기울기 분포 D를 바닥에 투영하면 면적 1 (∫ D·cosθ dω = 1)
  for (const r of [0.1, 0.3, 0.6, 1]) near(hemi((t) => M.ggxD(Math.cos(t), r) * Math.cos(t)), 1, 0.01, `거칠기 ${r}`);
});

test('shouldHaveLongerHighlightTailThanBlinnPhongWithSamePeak', () => {
  const r = 0.3;
  const n = M.phongExponentFor(r); // 꼭대기 밝기를 GGX와 맞춘 블린-퐁 지수
  near(M.blinnD(1, n), M.ggxD(1, r), 1e-9, '꼭대기 같음');
  const deg = (d) => Math.cos(d * Math.PI / 180);
  assert.ok(M.ggxD(deg(25), r) > 5 * M.blinnD(deg(25), n), '25도 꼬리: GGX가 훨씬 밝다');
});

// ---------- 다중 산란 / 에너지 보상 ----------
test('shouldLoseMoreEnergyWithSingleScatterGgxWhenRougher', () => {
  // 흰 금속(F=1)이 흰 하늘 아래에서 되돌려 보내는 빛의 비율. 1이어야 하는데 한 번 튕김만 세면 모자란다.
  const e = [0.2, 0.5, 0.8, 1].map((r) => M.directionalAlbedo(0.8, r));
  assert.ok(e[0] > 0.95, `매끈하면 거의 다 ${e[0]}`);
  for (let i = 1; i < e.length; i++) assert.ok(e[i] < e[i - 1], `거칠수록 줄어든다 ${e}`);
  assert.ok(e[3] < 0.85, `거칠기 1이면 눈에 띄게 잃는다 ${e[3]}`);
});

test('shouldReturnAllEnergyWhenAddingMultiScatterLobe', () => {
  for (const r of [0.5, 1]) {
    const lut = M.energyLut(r);
    for (const c of [0.3, 0.8]) {
      const single = M.hemisphereAlbedo(c, (n, v, l) => M.ggxSpec(n, v, l, r, 1));
      const both = M.hemisphereAlbedo(c, (n, v, l) => M.ggxSpec(n, v, l, r, 1) + M.multiScatter(lut, v[2], l[2]));
      assert.ok(single < 0.95, `한 번 튕김만: ${single}`);
      near(both, 1, 0.02, `거칠기 ${r} 시선 ${c} 보상 후`);
    }
  }
});

// ---------- 클리어 코트 ----------
const dirDeg = (deg) => [Math.sin(deg * Math.PI / 180), 0, Math.cos(deg * Math.PI / 180)];
test('shouldAddSharpCoatHighlightOnTopAndDimBaseUnderIt', () => {
  const n = [0, 0, 1], v = dirDeg(30);
  const base = { rough: 0.55, f0: 0.04 }, coat = { rough: 0.08, f0: 0.04 };
  const peak = M.clearCoat(n, v, dirDeg(-30), base, coat); // 코팅의 거울 방향
  const off = M.clearCoat(n, v, dirDeg(-5), base, coat);  // 거울 방향에서 25도 벗어남
  assert.ok(peak.coat > 10 * peak.base, `거울 방향: 코팅 ${peak.coat} ≫ 바탕 ${peak.base}`);
  assert.ok(off.coat < 0.1 * off.base, `벗어나면 코팅은 거의 0: ${off.coat}`);
  assert.ok(off.base < M.ggxSpec(n, v, dirDeg(-5), base.rough, base.f0), '바탕은 코팅을 통과한 만큼 어두워진다');
});

// ---------- 쉰 ----------
test('shouldGlowMoreAtGrazingViewWithSheen', () => {
  // 빛이 눈 가까이(20도 옆)에 있을 때: 공 정면 픽셀(시선 0도)과 가장자리 픽셀(시선 80도)
  const n = [0, 0, 1], r = 0.5;
  const front = M.sheen(n, dirDeg(0), dirDeg(20), r) * dirDeg(20)[2];
  const edge = M.sheen(n, dirDeg(80), dirDeg(60), r) * dirDeg(60)[2];
  assert.ok(edge > 3 * front, `가장자리 ${edge} > 정면 ${front} ×3`);
});

// ---------- 이방성 ----------
test('shouldStretchHighlightAcrossBrushLinesWithAnisotropicGgx', () => {
  // 결(솔질 자국)이 x 방향. 결을 가로지르는 y 방향으로 조각 기울기가 크게 흩어진다(거칠기 높음).
  const n = [0, 0, 1], t = [1, 0, 0];
  const tilt = (ax) => M.norm(ax === 'x' ? [Math.tan(0.25), 0, 1] : [0, Math.tan(0.25), 1]);
  const along = M.ggxAnisoD(n, t, tilt('x'), 0.15, 0.6);
  const across = M.ggxAnisoD(n, t, tilt('y'), 0.15, 0.6);
  assert.ok(across > 5 * along, `결을 가로지르는 쪽 ${across} ≫ 결 방향 ${along}`);
  near(M.ggxAnisoD(n, t, tilt('y'), 0.4, 0.4), M.ggxD(Math.cos(0.25), 0.4), 1e-9, '두 값이 같으면 보통 GGX');
});

// ---------- 서브서피스 산란 ----------
test('shouldLightPastTerminatorInRedWithSubsurfaceScattering', () => {
  const past = M.sssDiffuse(-0.15); // 빛이 닿지 않는 쪽으로 조금 넘어간 자리
  assert.equal(M.lambert(-0.15), 0, '보통 확산광은 0');
  assert.ok(past[0] > 0.05, `빨강이 넘어온다 ${past}`);
  assert.ok(past[2] < past[0] / 4, `파랑은 거의 없다 ${past}`);
  const lit = M.sssDiffuse(1);
  assert.ok(Math.min(...lit) > 0.75 * Math.max(...lit), `빛 받는 정면은 색이 거의 안 바뀐다 ${lit}`);
});

// ---------- 반투명 / 투과 ----------
test('shouldTransmitMoreThroughThinPartsOnlyWhenLightIsBehind', () => {
  const n = [0, 0, 1]; // 잎 앞면이 눈을 본다
  const behind = [0.2, 0.3, -0.93], front = [0.2, 0.3, 0.93];
  const thin = M.transmit(n, behind, 1), thick = M.transmit(n, behind, 3);
  assert.ok(thin[1] > 2 * thick[1], `얇은 잎살 ${thin} > 두꺼운 잎맥 ${thick}`);
  assert.deepEqual(M.transmit(n, front, 1), [0, 0, 0], '빛이 앞에 있으면 투과 없음');
  assert.ok(thin[1] > thin[2] * 2, `초록이 가장 잘 통과 ${thin}`);
});

// ---------- 박막 간섭 ----------
test('shouldReflectAlmostNothingWhenFilmIsFarThinnerThanLight', () => {
  for (const lam of [450, 550, 650]) assert.ok(M.thinFilm(lam, 5, 1) < 0.005, `${lam}nm`);
  assert.ok(M.thinFilm(550, 103, 1) > 0.07, '두께 103nm에서 초록이 강하게');
});

test('shouldShiftBrightestColorTowardBlueWhenViewedObliquely', () => {
  const peak = (cosI) => { let best = 0, at = 0; for (let lam = 400; lam <= 700; lam += 5) { const r = M.thinFilm(lam, 110, cosI); if (r > best) { best = r; at = lam; } } return at; };
  const front = peak(1), oblique = peak(Math.cos(60 * Math.PI / 180));
  assert.ok(front - oblique >= 60, `정면 ${front}nm → 60도 ${oblique}nm`);
});

// ---------- 러프니스/메탈니스 워크플로 ----------
test('shouldUseBaseColorAsReflectionWithNoDiffuseWhenMetallic', () => {
  const iron = M.metalRough([0.56, 0.57, 0.58], 1);
  assert.deepEqual(iron.diffuse, [0, 0, 0]);
  assert.deepEqual(iron.f0, [0.56, 0.57, 0.58]);
  const rust = M.metalRough([0.45, 0.2, 0.1], 0);
  assert.deepEqual(rust.diffuse, [0.45, 0.2, 0.1]);
  assert.deepEqual(rust.f0, [0.04, 0.04, 0.04], '금속이 아니면 정면 반사율 4%');
  const half = M.metalRough([1, 0, 0], 0.5);
  near(half.f0[0], 0.52, 1e-9); near(half.diffuse[0], 0.5, 1e-9);
});

// ---------- 패럴랙스 오클루전 매핑 ----------
// 깊이 지도(0 = 표면 위, 1 = 가장 깊음)를 시선 방향으로 파고 들어가 처음 닿는 자리를 찾는다.
test('shouldFindDeeperSpotFurtherAlongObliqueViewRay', () => {
  const flat = () => 0.5;
  near(M.pomHit(flat, 10, 0, 1), 10, 1e-9, '정면에서 보면 제자리');
  near(M.pomHit(flat, 10, 2, 1, 200), 11, 0.02, '기울기 2 × 깊이 0.5 = 1칸 밀림');
});

test('shouldHideGapBehindTallStoneWhenViewedObliquely', () => {
  // x 0~4 돌 윗면(깊이 0), 4~6 틈(깊이 1), 6~ 돌
  const stones = (x) => (x >= 4 && x < 6 ? 1 : 0);
  const steep = M.pomHit(stones, 3.5, 0, 1); // 정면: 돌
  const gapFront = M.pomHit(stones, 4.5, 0, 1); // 정면: 틈이 보인다
  const gapSide = M.pomHit(stones, 4.5, -3, 1); // 왼쪽 비스듬히: 틈 바닥 대신 왼쪽 돌의 옆면에 닿는다
  assert.equal(stones(steep), 0);
  assert.equal(stones(gapFront), 1);
  assert.ok(gapSide < 4 + 1e-6, `틈이 가려져 돌에 닿음 x=${gapSide}`);
});

// ---------- BRDF ----------
const MATTE = { albedo: 0.8, rough: 1, f0: 0 }, GLOSSY = { albedo: 0.3, rough: 0.3, f0: 0.04 }, MIRRORISH = { albedo: 0, rough: 0.1, f0: 0.9 };
test('shouldGiveSameValueWhenSwappingLightAndViewInBrdf', () => {
  const n = [0, 0, 1], a = M.norm([0.3, 0.2, 0.9]), b = M.norm([-0.6, 0.1, 0.5]);
  for (const m of [MATTE, GLOSSY, MIRRORISH]) near(M.brdf(m, n, a, b), M.brdf(m, n, b, a), 1e-9);
});

test('shouldSendLightAroundMirrorDirectionWhenSmoothButEverywhereWhenMatte', () => {
  const n = [0, 0, 1], l = dirDeg(-40);
  const ratio = (m) => M.brdf(m, n, dirDeg(40), l) / M.brdf(m, n, dirDeg(10), l); // 거울 방향 / 30도 벗어난 방향
  near(ratio(MATTE), 1, 1e-9, '무광: 어느 쪽이든 같다');
  assert.ok(ratio(MIRRORISH) > 100, `거울에 가까우면 거울 방향에 몰린다 ${ratio(MIRRORISH)}`);
  assert.ok(ratio(GLOSSY) > 2 && ratio(GLOSSY) < ratio(MIRRORISH), `광택은 그 사이 ${ratio(GLOSSY)}`);
});
