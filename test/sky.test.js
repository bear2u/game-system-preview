import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/core/sky.js';
import { rng } from '../src/engine/draw.js';
const D = { rng };

const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;
const deg = (d) => (d * Math.PI) / 180;

// 굴절 (스넬 법칙)
test('shouldBendRayTowardNormalWhenEnteringWater', () => {
  const t2 = S.refractAngle(deg(30), 1, 1.33);
  assert.ok(near(t2, Math.asin(0.5 / 1.33)));
  assert.ok(t2 < deg(30));
});

test('shouldShowSubmergedPointAtDepthOverNWhenSeenFromAbove', () => {
  // 수면 y=0, 눈은 거의 바로 위, 물속 40px 점은 40/1.33 ≈ 30px 깊이로 보인다
  const a = S.apparentPoint({ x: 0, y: -200 }, { x: 0.5, y: 40 }, 0, 1.33);
  assert.ok(near(a.y, 40 / 1.33, 0.05), `y=${a.y}`);
  // 비스듬히 보면 더 얕게 보이고, 진짜 광선이 지나는 수면 점은 눈과 물체 사이에 있다
  const b = S.apparentPoint({ x: 0, y: -100 }, { x: 120, y: 40 }, 0, 1.33);
  assert.ok(b.y < 40 / 1.33 && b.y > 0);
  assert.ok(b.sx > 0 && b.sx < 120);
});

// 수중 흡수 (Beer-Lambert: T = e^(-σd), 색마다 σ가 다르다)
test('shouldLoseRedBeforeBlueWithDepthUnderBeerLambert', () => {
  const sigma = [0.4, 0.07, 0.03]; // 1m당 흡수 (빨강이 가장 큼)
  assert.deepEqual(S.transmittance(sigma, 0), [1, 1, 1]);
  const t5 = S.transmittance(sigma, 5);
  assert.ok(near(t5[0], Math.exp(-2)));
  assert.ok(near(t5[2], Math.exp(-0.15)));
  const red = S.underwater([220, 40, 40], 5, sigma, [0, 0, 0]);
  const blue = S.underwater([40, 40, 220], 5, sigma, [0, 0, 0]);
  assert.ok(red[0] < 220 * 0.14 && blue[2] > 220 * 0.85);
});

// 대기 산란 (레일리: 산란 세기 ∝ 파장^-4)
test('shouldScatterBlueMoreThanRedByInverseFourthPower', () => {
  const ratio = S.rayleighTau(440) / S.rayleighTau(680);
  assert.ok(near(ratio, (680 / 440) ** 4));
  assert.ok(near(S.rayleighTau(550), 0.097, 1e-9)); // 지상에서 수직 광학 두께 (초록)
});

test('shouldMakeZenithBlueAtNoonAndHorizonTowardSunRedAtSunset', () => {
  // 한낮: 해 고도 70°, 천정을 본다 → 파랑 > 초록 > 빨강
  const noon = S.skyRadiance(deg(90), deg(70), Math.cos(deg(20)));
  assert.ok(noon[2] > noon[1] && noon[1] > noon[0], `noon=${noon}`);
  // 해질녘: 해 고도 1°, 해 쪽 지평선 근처(고도 3°)를 본다 → 빨강 > 파랑
  const dusk = S.skyRadiance(deg(3), deg(1), Math.cos(deg(2)));
  assert.ok(dusk[0] > dusk[2] * 3, `dusk=${dusk}`);
  // 같은 해질녘에도 천정은 빨강이 가장 약하다
  const duskZenith = S.skyRadiance(deg(90), deg(1), Math.cos(deg(89)));
  assert.ok(duskZenith[0] < duskZenith[2], `duskZenith=${duskZenith}`);
});

test('shouldGlowAroundSunFromForwardAerosolScattering', () => {
  // 레일리만 있으면 해 옆과 90° 옆의 차이는 위상 함수 2배가 한계다. 에어로졸(미 산란)은 앞쪽으로 강하게 흩어 해 둘레가 빛난다.
  const nearSun = S.skyRadiance(deg(30), deg(30), Math.cos(deg(5)));
  const side = S.skyRadiance(deg(30), deg(30), Math.cos(deg(90)));
  assert.ok(nearSun[1] > side[1] * 3, `near=${nearSun} side=${side}`);
});

// 대기 원근 (거리만큼 하늘색과 섞인다: f = 1 - e^(-밀도·거리))
test('shouldBlendFartherMountainsMoreWithSkyColor', () => {
  assert.equal(S.fogAmount(0, 0.08), 0);
  assert.ok(near(S.fogAmount(12.5, 0.08), 1 - Math.exp(-1)));
  const far = S.fogAmount(25, 0.08), close = S.fogAmount(1, 0.08);
  assert.ok(far > 0.8 && close < 0.1);
  assert.deepEqual(S.applyFog([0, 100, 0], [200, 200, 255], 0.5), [100, 150, 127.5]);
});

// 높이 포그 (밀도 = base·e^(-k·높이), 시선을 따라 적분)
test('shouldThickenHeightFogInValleyAndClearOnPeaks', () => {
  const base = 0.002, k = 1 / 150; // 1m당 밀도, 높이 150m마다 1/e
  // 수평 시선: 광학 두께 = base·e^(-kh)·d
  assert.ok(near(S.heightFogDepth(100, 100, 1000, base, k), base * Math.exp(-k * 100) * 1000));
  // 카메라 150m에서 4km 떨어진 골짜기(20m)와 봉우리(900m)
  const valley = S.fogFromDepth(S.heightFogDepth(150, 20, 4000, base, k));
  const peak = S.fogFromDepth(S.heightFogDepth(150, 900, 4000, base, k));
  assert.ok(valley > 0.9 && peak < 0.5, `valley=${valley} peak=${peak}`);
});

// 갓 레이 (작은 해상도 공기 칸마다 해 쪽으로 걸어가며 가림막에 막히는지 본다)
test('shouldLightAirOnlyBehindGapsInOccluder', () => {
  // 20×20, 해는 (10,0). 줄 y=5는 가림막(1)인데 x=9~11만 뚫려 있다.
  const w = 20, h = 20;
  const mask = new Float32Array(w * h);
  for (let x = 0; x < w; x++) mask[5 * w + x] = x >= 9 && x <= 11 ? 0 : 1;
  const rays = S.godRays(mask, w, h, 10, 0, { steps: 20 });
  assert.equal(rays[15 * w + 10], 1); // 틈 아래 공기: 해까지 막힘 없음
  assert.equal(rays[15 * w + 3], 0); // 가림막 아래: 막힘
  assert.equal(rays[2 * w + 3], 1); // 가림막 위: 원래 밝음
  assert.equal(rays[5 * w + 3], 0); // 가림막 자체는 빛나는 공기가 아니다
});

// 비: 땅에 닿은 빗방울은 위에서 다시 떨어지고, 물보라 입자를 남긴다
test('shouldSpawnSplashWhenRainDropHitsSurface', () => {
  const surfaceAt = () => 100;
  const make = () => ({ drops: [{ x: 50, y: 96, vx: 0, vy: 8 }], splashes: [] });
  const on = make();
  S.stepRain(on, D.rng(1), { surfaceAt, top: 0, width: 200, splash: 3 });
  assert.equal(on.splashes.length, 3);
  assert.ok(on.splashes.every((p) => p.vy < 0 && Math.abs(p.y - 100) < 1e-9));
  assert.ok(on.drops[0].y < 20); // 위에서 다시 떨어진다
  const off = make();
  S.stepRain(off, D.rng(1), { surfaceAt, top: 0, width: 200, splash: 0 });
  assert.equal(off.splashes.length, 0);
  assert.deepEqual(off.drops, on.drops); // 같은 난수면 빗방울 자체는 똑같다
});

test('shouldStretchRainStreakWithSpeedTimesShutter', () => {
  assert.equal(S.streakLength({ vx: 0, vy: 8 }, 3), 24);
  assert.ok(near(S.streakLength({ vx: 6, vy: 8 }, 2), 20));
});

// FFT 바다: 파 여러 개의 합을 역 FFT 한 번으로 구한다
test('shouldMatchDirectWaveSumWhenUsingInverseFft', () => {
  const waves = S.oceanSpectrum({ n: 16, length: 160, seed: 3 });
  const h = S.oceanHeights(waves, 16, 160, 2.5);
  for (let j = 0; j < 16; j++) {
    const x = (j * 160) / 16;
    const direct = waves.reduce((sum, w) => sum + w.amp * Math.cos(w.k * x - w.omega * 2.5 + w.phase), 0);
    assert.ok(near(h[j], direct, 1e-9), `j=${j} fft=${h[j]} direct=${direct}`);
  }
});

test('shouldMoveLongWavesFasterWithDeepWaterDispersion', () => {
  const waves = S.oceanSpectrum({ n: 64, length: 160, seed: 1 });
  assert.equal(waves.length, 31);
  const c = waves.map((w) => w.omega / w.k); // 위상 속도 = √(g/k)
  assert.ok(near(c[0], Math.sqrt(9.81 / waves[0].k)));
  for (let i = 1; i < c.length; i++) assert.ok(c[i] < c[i - 1]);
  // 가장 큰 파는 바람 세기로 정해지는 봉우리 근처에 있다 (너무 길거나 짧은 파는 작다)
  const peak = waves.reduce((a, b) => (b.amp > a.amp ? b : a));
  assert.ok(peak.m > 1 && peak.m < 10, `peak m=${peak.m}`);
});

// 거품: 수면 경사가 가파른 곳에 생기고, 시간이 지나면 옅어진다
test('shouldAddFoamWhereWaveSlopeIsSteepAndFadeOverTime', () => {
  const h = [0, 0, 0, 3, 0, 0, 0, 0]; // 3번 점 양옆이 가파르다 (칸 간격 1)
  const foam = new Array(8).fill(0);
  S.updateFoam(foam, h, 1, { threshold: 1, decay: 0.5 });
  assert.equal(foam[2], 1); // 경사 (3-0)/2 = 1.5
  assert.equal(foam[4], 1);
  assert.equal(foam[6], 0); // 평평
  S.updateFoam(foam, new Array(8).fill(0), 1, { threshold: 1, decay: 0.5 });
  assert.equal(foam[2], 0.5);
});

// 해안선 젖음: 물에 잠긴 모래는 젖음 1, 물이 빠지면 조금씩 마른다
test('shouldWetSandUnderWaterAndDryAfterWaterRetreats', () => {
  const xs = [0, 10, 20, 30];
  const wet = [0, 0, 0, 0];
  S.updateWetness(wet, xs, 25, 0.1); // 물 끝이 x=25: 0·10·20이 잠김
  assert.deepEqual(wet, [1, 1, 1, 0]);
  S.updateWetness(wet, xs, 5, 0.1); // 물이 x=5까지 빠짐
  assert.ok(near(wet[0], 1) && near(wet[1], 0.9) && near(wet[2], 0.9) && wet[3] === 0);
  for (let i = 0; i < 20; i++) S.updateWetness(wet, xs, 5, 0.1);
  assert.equal(wet[1], 0); // 0 아래로 내려가지 않는다
  assert.deepEqual(S.sandColor([220, 200, 150], 1), [132, 112, 75]); // 다 젖으면 약 60% 밝기, 파랑은 50%
});

// 참여 매질: 지나가는 빛은 그대로 통과 + 흩어짐 + 흡수로 나뉜다
test('shouldSplitLightIntoTransmittedScatteredAndAbsorbed', () => {
  const r = S.mediumStep(1, 0.3, 0.1, 2); // σs 0.3, σa 0.1, 거리 2
  assert.ok(near(r.transmitted, Math.exp(-0.8)));
  assert.ok(near(r.transmitted + r.scattered + r.absorbed, 1));
  assert.ok(near(r.scattered / r.absorbed, 3)); // 줄어든 빛은 σs:σa 비율로 나뉜다
  const air = S.mediumStep(1, 0, 0, 5);
  assert.equal(air.transmitted, 1);
});

// 볼류메트릭 구름: 칸마다 해 쪽으로 걸으며 밀도를 모아 Beer-Lambert로 받는 빛을 구한다
test('shouldDarkenCloudBottomWhenSunIsAbove', () => {
  const w = 10, h = 10;
  const dens = new Float32Array(w * h);
  for (let y = 2; y < 8; y++) for (let x = 2; x < 8; x++) dens[y * w + x] = 1;
  const sunUp = { x: 0, y: -1 };
  const top = S.cloudLight(dens, w, h, 5, 2, sunUp, 0.5);
  const bottom = S.cloudLight(dens, w, h, 5, 7, sunUp, 0.5);
  assert.ok(near(top, Math.exp(-0.5 * 0)) || top > 0.9);
  assert.ok(near(bottom, Math.exp(-0.5 * 5)), `bottom=${bottom}`);
  // 해가 오른쪽에 있으면 오른쪽 가장자리가 밝다
  const sunRight = { x: 1, y: 0 };
  assert.ok(S.cloudLight(dens, w, h, 7, 5, sunRight, 0.5) > S.cloudLight(dens, w, h, 2, 5, sunRight, 0.5));
});

// 볼류메트릭 포그(프록셀): 칸마다 등불까지 막힘 없는지 보고, 거리에 따라 줄어든 빛을 안개 밀도만큼 흩는다
test('shouldLightFogNearLampAndLeaveShadowShaftBehindOccluder', () => {
  const w = 20, h = 20;
  const mask = new Float32Array(w * h);
  mask[8 * w + 10] = 1; mask[8 * w + 11] = 1; // 등불 (10,2) 아래 y=8에 작은 가림막
  const L = S.froxelLight(mask, w, h, 10, 2, { density: 0.5, intensity: 1, radius: 6 });
  assert.ok(L[4 * w + 10] > L[16 * w + 4]); // 등불 가까운 칸이 먼 칸보다 밝다
  assert.equal(L[14 * w + 10], 0); // 가림막 바로 뒤(아래)는 그림자 기둥
  assert.ok(L[14 * w + 6] > 0); // 옆으로 비켜난 칸은 빛을 받는다
  assert.ok(near(L[2 * w + 13], 0.5 / (1 + 9 / 36))); // 밀도 × 세기 / (1 + 거리²/반경²)
});

test('shouldDimBlueSunlightFirstWhenSunIsLow', () => {
  const high = S.sunColor(deg(90));
  for (let c = 0; c < 3; c++) assert.ok(near(high[c], Math.exp(-(S.rayleighTau(S.WAVELENGTHS[c]) + S.MIE_TAU)), 1e-3));
  const low = S.sunColor(deg(-1));
  assert.ok(low[2] < 0.01 && low[0] > low[2] * 10, `low=${low}`);
});
