import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../src/core/cam-b.js';

// 검은 바탕에 흰 세로선 하나가 있는 작은 이미지
function lineImage(w, h, lineX) {
  const img = K.makeImage(w, h, [0, 0, 0]);
  for (let y = 0; y < h; y++) K.setPx(img, lineX, y, [255, 255, 255]);
  return img;
}
// 한 줄(y)에서 채널 c가 가장 밝은 x
const brightestX = (img, y, c) => {
  let best = -1, bx = -1;
  for (let x = 0; x < img.w; x++) { const v = K.getPx(img, x, y)[c]; if (v > best) { best = v; bx = x; } }
  return bx;
};

test('shouldPushRedOutwardAndBlueInwardAtEdgeWhenChromatic', () => {
  // 가운데(x=40)와 오른쪽 가장자리(x=74) 두 선. k=0.06이면 가장자리 이동은 (74-40)*0.06 ≈ 2px
  const img = lineImage(81, 21, 74);
  K.setPx(img, 40, 10, [255, 255, 255]);
  const out = K.chromatic(img, 0.06);
  assert.ok(brightestX(out, 3, 0) > 74, 'R은 바깥(오른쪽)으로');
  assert.ok(brightestX(out, 3, 2) < 74, 'B는 안쪽(왼쪽)으로');
  assert.equal(brightestX(out, 3, 1), 74, 'G는 그대로');
  assert.deepEqual(K.getPx(out, 40, 10), [255, 255, 255], '가운데는 어긋나지 않는다');
  assert.ok(Math.abs(K.chromaticOffset(74, 10, 81, 21, 0.06) - 2.04) < 1e-9);
  assert.equal(K.chromaticOffset(40, 10, 81, 21, 0.06), 0);
  assert.deepEqual(K.chromatic(img, 0).data, img.data, '강도 0이면 원본 그대로');
});

const meanStd = (img) => {
  let s = 0, s2 = 0; const n = img.w * img.h;
  for (let i = 0; i < n; i++) { const v = img.data[i * 4 + 1]; s += v; s2 += v * v; }
  const m = s / n; return { mean: m, std: Math.sqrt(s2 / n - m * m) };
};

test('shouldAddStrongerNoiseToDarkPixelsWhenGrain', () => {
  const dark = K.makeImage(60, 60, [30, 30, 30]), bright = K.makeImage(60, 60, [220, 220, 220]);
  const gd = meanStd(K.grain(dark, 40, 7)), gb = meanStd(K.grain(bright, 40, 7));
  assert.ok(gd.std > gb.std * 1.8, `어두운 곳 ${gd.std.toFixed(1)} > 밝은 곳 ${gb.std.toFixed(1)}`);
  assert.ok(Math.abs(gd.mean - 30) < 3 && Math.abs(gb.mean - 220) < 3, '평균 밝기는 거의 그대로');
  assert.deepEqual(K.grain(dark, 40, 7).data, K.grain(dark, 40, 7).data, '같은 시드면 같은 노이즈');
  assert.notDeepEqual(K.grain(dark, 40, 7).data, K.grain(dark, 40, 8).data, '시드가 바뀌면 다른 노이즈');
  assert.deepEqual(K.grain(dark, 0, 7).data, dark.data, '양 0이면 원본 그대로');
});

test('shouldDarkenCornerToOneMinusStrengthAndKeepCenterWhenVignette', () => {
  const w = 81, h = 41;
  assert.equal(K.vignetteFactor(40, 20, w, h, 0.6), 1);
  assert.ok(Math.abs(K.vignetteFactor(0, 0, w, h, 0.6) - 0.4) < 1e-9);
  assert.ok(K.vignetteFactor(20, 20, w, h, 0.6) > K.vignetteFactor(5, 20, w, h, 0.6), '바깥으로 갈수록 어두워진다');
  const img = K.makeImage(w, h, [200, 200, 200]);
  const out = K.vignette(img, 0.6);
  assert.deepEqual(K.getPx(out, 40, 20), [200, 200, 200]);
  assert.deepEqual(K.getPx(out, 0, 0), [80, 80, 80]);
  assert.deepEqual(K.vignette(img, 0).data, img.data);
});

const brightestY = (img, x, c = 1) => {
  let best = -1, by = -1;
  for (let y = 0; y < img.h; y++) { const v = K.getPx(img, x, y)[c]; if (v > best) { best = v; by = y; } }
  return by;
};

test('shouldBowStraightLineTowardCenterAtEdgesWhenBarrel', () => {
  // 가로선 y=6 (중심 y=20보다 위). 배럴 왜곡이면 양 끝이 중심 쪽(아래)으로 휜다.
  const w = 81, h = 41, img = K.makeImage(w, h, [0, 0, 0]);
  for (let x = 0; x < w; x++) K.setPx(img, x, 6, [255, 255, 255]);
  const out = K.barrel(img, 0.3);
  const mid = brightestY(out, 40), end = brightestY(out, 10);
  assert.ok(end > mid, `끝(${end})이 가운데(${mid})보다 중심 쪽`);
  assert.deepEqual(K.barrelSource(40, 20, w, h, 0.3), [40, 20], '중심은 고정');
  const [sx, sy] = K.barrelSource(70, 8, w, h, 0.3);
  const [fx, fy] = K.barrelForward(sx, sy, w, h, 0.3);
  assert.ok(Math.abs(fx - 70) < 1e-3 && Math.abs(fy - 8) < 1e-3, '정방향과 역방향이 맞물린다');
  assert.deepEqual(K.barrel(img, 0).data, img.data, 'k=0이면 원본 그대로');
});

test('shouldAddRedGlowOnlyAroundBrightPixelsWhenHalation', () => {
  // 어두운 바탕(20) 가운데 4x4 흰 사각형(x,y 28..31)
  const img = K.makeImage(60, 60, [20, 20, 20]);
  for (let y = 28; y < 32; y++) for (let x = 28; x < 32; x++) K.setPx(img, x, y, [255, 255, 255]);
  const opt = { threshold: 200, radius: 3, strength: 1 };
  const out = K.halation(img, opt);
  const [r, g, b] = K.getPx(out, 33, 29); // 사각형 오른쪽 2px 옆
  assert.ok(r - 20 > 3 * (b - 20) && r - 20 >= 20, `붉게 번진다 (R+${r - 20}, B+${b - 20})`);
  assert.ok(g - 20 > b - 20, '주황 쪽: G가 B보다 조금 더');
  assert.deepEqual(K.getPx(out, 5, 5), [20, 20, 20], '먼 곳은 그대로');
  const dim = K.makeImage(30, 30, [150, 150, 150]);
  assert.deepEqual(K.halation(dim, opt).data, dim.data, '임계보다 밝은 곳이 없으면 그대로');
  assert.deepEqual(K.halation(img, { ...opt, strength: 0 }).data, img.data);
});

// 기울어진 반평면: y > 0.4x + 3 아래쪽이 물체
const slope = (x, y) => y > 0.4 * x + 3;

test('shouldGiveOnlyZeroOrOneWhenPointSampledAndQuarterStepsWithMsaa4', () => {
  const one = K.rasterize(20, 12, slope, K.POINT);
  assert.ok([...one].every((v) => v === 0 || v === 1), '1샘플은 0 아니면 1 (계단)');
  const msaa = K.rasterize(20, 12, slope, K.MSAA4);
  assert.ok([...msaa].every((v) => Math.abs(v * 4 - Math.round(v * 4)) < 1e-9), 'MSAA 4x는 0.25 단위');
  assert.ok([...msaa].some((v) => v > 0 && v < 1), '경계에 중간값이 생긴다');
  const truth = K.rasterize(20, 12, slope, K.SUPER);
  assert.ok(K.edgeError(msaa, truth) < K.edgeError(one, truth) / 2, '경계 오차가 절반 아래로');
});

test('shouldBlendOnlyEdgePixelsWhenFxaa', () => {
  const w = 20, h = 12, one = K.rasterize(w, h, slope, K.POINT);
  const fx = K.fxaa(one, w, h);
  const truth = K.rasterize(w, h, slope, K.SUPER);
  assert.ok(K.edgeError(fx, truth) < K.edgeError(one, truth), '경계 오차가 줄어든다');
  for (let i = 0; i < w * h; i++) {
    const x = i % w, y = Math.floor(i / w);
    const flat = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => {
      const xx = Math.min(w - 1, Math.max(0, x + dx)), yy = Math.min(h - 1, Math.max(0, y + dy));
      return one[yy * w + xx] === one[i];
    });
    if (flat) assert.equal(fx[i], one[i], `평평한 곳(${x},${y})은 그대로`);
  }
  assert.ok([...fx].some((v, i) => v !== one[i]), '경계는 바뀐다');
});

test('shouldConvergeToCoverageWhenAccumulatingJitteredSamples', () => {
  const w = 20, h = 12, truth = K.rasterize(w, h, slope, K.SUPER);
  const point = K.rasterize(w, h, slope, K.POINT);
  const taa = K.createTaa(w, h, 0.1);
  K.taaStep(taa, slope);
  assert.ok([...taa.hist].every((v) => v === 0 || v === 1), '첫 프레임은 1샘플이라 아직 계단');
  for (let i = 0; i < 40; i++) K.taaStep(taa, slope);
  assert.deepEqual(K.taaJitter(0), [0.5, 1 / 3], '지터는 Halton(2,3) 수열');
  assert.ok(K.edgeError(taa.hist, truth) < K.edgeError(point, truth) / 2, '누적하면 경계 오차가 절반 아래로');
});

test('shouldLeaveGhostWhereObjectWasWhenHistoryIsNotRejected', () => {
  const w = 30, h = 12, box = (x0) => (x, y) => x > x0 && x < x0 + 6 && y > 3 && y < 9;
  const taa = K.createTaa(w, h, 0.1);
  for (let i = 0; i < 30; i++) K.taaStep(taa, box(3));
  for (let i = 0; i < 3; i++) K.taaStep(taa, box(18));
  const truth = K.rasterize(w, h, box(18), K.SUPER);
  const ghosts = K.ghostCount(taa.hist, truth);
  assert.ok(ghosts >= 20, `떠난 자리에 잔상 ${ghosts}픽셀`);
  assert.equal(K.ghostCount(K.rasterize(w, h, box(18), K.POINT), truth), 0, '1샘플 화면에는 잔상이 없다');
  for (let i = 0; i < 40; i++) K.taaStep(taa, box(18));
  assert.equal(K.ghostCount(taa.hist, truth), 0, '오래 멈추면 잔상이 빠진다');
});

test('shouldMatchNativeAfterFourJitteredLowResFrames', () => {
  const w = 20, h = 12, native = K.rasterize(w, h, slope, K.POINT);
  const lowUp = K.upscale2x(K.rasterize(w / 2, h / 2, slope, K.POINT, 2), w / 2, h / 2);
  const diff = (a) => a.reduce((s, v, i) => s + Math.abs(v - native[i]), 0);
  assert.ok(diff(lowUp) > 0, '낮은 해상도를 늘리기만 하면 네이티브와 다르다');
  const u = K.createTaau(w, h);
  K.taauStep(u, slope);
  assert.ok(diff(u.hist) > 0, '1프레임만으로는 아직 부족');
  for (let i = 0; i < 3; i++) K.taauStep(u, slope);
  assert.equal(diff(u.hist), 0, '지터 4프레임이면 네이티브 1샘플과 똑같다');
  assert.equal(u.rendered, (w / 2) * (h / 2), '프레임마다 그리는 픽셀은 25%');
});

test('shouldFlickerFewerPixelsWhenFilteredThanPointSampled', () => {
  // 폭 0.5px 가는 선이 프레임마다 0.15px씩 옆으로 움직인다
  const line = (t) => (x, y) => Math.abs(x - (0.3 * y + 4 + 0.15 * t)) < 0.25;
  const total = (samples) => {
    let n = 0, prev = K.rasterize(16, 16, line(0), samples);
    for (let t = 1; t <= 40; t++) { const cur = K.rasterize(16, 16, line(t), samples); n += K.flickerCount(prev, cur); prev = cur; }
    return n;
  };
  assert.equal(K.flickerCount(new Float32Array([0, 1, 0.2]), new Float32Array([1, 0.6, 0.6])), 1, '밝기가 0.5 이상 튄 픽셀만 센다');
  const point = total(K.POINT), filtered = total(K.SUPER);
  assert.ok(point >= 30, `1샘플: ${point}번 깜빡임`);
  assert.equal(filtered, 0, '면적 필터: 깜빡임 0');
});
