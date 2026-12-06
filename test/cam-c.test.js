import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../src/core/cam-c.js';

// 검은 바탕(id 0)에 흰 물체(id 1, 폭 4칸)가 x0에 있는 한 줄짜리 프레임
function barFrame(w, x0, { tex = false } = {}) {
  const f = K.makeFrame(w, 1);
  for (let x = x0; x < x0 + 4 && x < w; x++) {
    const v = tex ? ((x - x0) % 2 ? 0.2 : 1) : 1;
    K.setColor(f, x, 0, [v, v, v]);
    f.id[x] = 1;
  }
  return f;
}
// 물체를 프레임마다 1칸씩 오른쪽으로 옮기며 n프레임 누적한다
function runBar(opts, n = 12, tex = false) {
  let hist = K.startHistory(barFrame(32, 2, { tex }));
  for (let i = 1; i <= n; i++) hist = K.temporalStep(hist, barFrame(32, 2 + i, { tex }), { ...opts, mv: K.uniformMotion(1, 0, 1) });
  return { hist, truth: barFrame(32, 2 + n, { tex }) };
}

test('shouldLeaveGhostBehindMovingObjectWhenBlendingWithoutMotionVectors', () => {
  const { hist, truth } = runBar({ alpha: 0.1, useMv: false, reject: false });
  // 물체가 지나간 자리(x=2..13)에 흰색이 남아 있다
  const ghost = K.countWrong(hist, truth, 0.1);
  assert.ok(ghost >= 8, `잔상 칸 ${ghost}`);
});

test('shouldRemoveGhostWhenReprojectingAndRejectingMismatchedIds', () => {
  const { hist, truth } = runBar({ alpha: 0.1, useMv: true, reject: true });
  assert.equal(K.countWrong(hist, truth, 0.1), 0);
});

test('shouldKeepMovingTextureSharpOnlyWhenReprojectedWithMotionVectors', () => {
  // 줄무늬 물체. 두 경우 모두 id가 다른 히스토리는 버린다. 차이는 모션 벡터뿐.
  const noMv = runBar({ alpha: 0.1, useMv: false, reject: true }, 12, true);
  const withMv = runBar({ alpha: 0.1, useMv: true, reject: true }, 12, true);
  assert.ok(K.countWrong(noMv.hist, noMv.truth, 0.1) >= 2);
  assert.equal(K.countWrong(withMv.hist, withMv.truth, 0.1), 0);
});

// 회색 바탕(0.5, id 0)에 ±0.25 노이즈, 물체(id 1)는 폭 4칸 기둥. 정답은 노이즈 없는 값.
function noisyFrame(w, h, x0, f, amp = 0.25) {
  const cur = K.makeFrame(w, h), truth = K.makeFrame(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const obj = x >= x0 && x < x0 + 4;
    const v = obj ? 0.9 : 0.5;
    const n = (K.hash01(x, y, f, 7) * 2 - 1) * amp;
    K.setColor(truth, x, y, [v, v, v]);
    K.setColor(cur, x, y, [v + n, v + n, v + n]);
    cur.id[y * w + x] = truth.id[y * w + x] = obj ? 1 : 0;
  }
  return { cur, truth };
}
function runNoisy(opts, n = 16) {
  let hist = K.startHistory(noisyFrame(32, 8, 2, 0).cur);
  let last;
  for (let i = 1; i <= n; i++) {
    last = noisyFrame(32, 8, 2 + i, i);
    hist = K.temporalStep(hist, last.cur, { alpha: 0.1, useMv: true, reject: true, mv: K.uniformMotion(1, 0, 1), ...opts });
  }
  return { hist, truth: last.truth };
}

test('shouldMarkOnlyRevealedColumnBehindMovingObjectWhenRejecting', () => {
  const { hist } = runNoisy({});
  // 마지막 프레임: 물체가 x=18..21 → 방금 드러난 칸은 x=17 한 줄(8칸)
  const cols = new Set();
  for (let p = 0; p < hist.w * hist.h; p++) if (hist.revealed[p]) cols.add(p % hist.w);
  assert.deepEqual([...cols], [17]);
});

test('shouldReduceNoiseInFreshPixelsWhenFilledFromSameIdNeighbors', () => {
  const plain = runNoisy({});
  const filled = runNoisy({ fill: 2 });
  // 방금(3프레임 안에) 드러난 바탕 칸의 평균 오차. fill은 버린 칸의 히스토리를 같은 id 이웃 히스토리로 채운다.
  const fresh = ({ hist }) => (p) => hist.id[p] === 0 && p % hist.w >= 15 && p % hist.w <= 17;
  const e = (r) => K.meanError(r.hist, r.truth, fresh(r));
  assert.ok(e(filled) < e(plain) * 0.5, `${e(filled)} vs ${e(plain)}`);
});

// 왼쪽 절반 어두운(0.2, id 0) / 오른쪽 밝은(0.8, id 1) 판에 ±0.3 노이즈 (한 장, 고정)
function edgeImage(w = 32, h = 16) {
  const noisyImg = K.makeFrame(w, h), truth = K.makeFrame(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const right = x >= w / 2;
    const v = right ? 0.8 : 0.2;
    const n = (K.hash01(x, y, 0, 11) * 2 - 1) * 0.3;
    K.setColor(truth, x, y, [v, v, v]);
    K.setColor(noisyImg, x, y, [v + n, v + n, v + n]);
    noisyImg.id[y * w + x] = truth.id[y * w + x] = right ? 1 : 0;
  }
  return { noisyImg, truth };
}

test('shouldReduceNoiseMoreWithEachATrousPass', () => {
  const { noisyImg, truth } = edgeImage();
  const steps = K.atrous(noisyImg, 4, { edgeStop: true });
  const errs = [noisyImg, ...steps].map((im) => K.meanError(im, truth));
  for (let i = 1; i < errs.length; i++) assert.ok(errs[i] < errs[i - 1], errs.join(', '));
  assert.ok(errs[4] < errs[0] * 0.3, errs.join(', '));
  // 간격은 1, 2, 4, 8칸으로 두 배씩 벌어진다
  assert.deepEqual(steps.map((s) => s.step), [1, 2, 4, 8]);
});

test('shouldKeepEdgeSharpWhenEdgeStoppingByIdButBlurItWithPlainKernel', () => {
  const { noisyImg, truth } = edgeImage();
  const edge = (p) => Math.abs((p % 32) - 15.5) < 3; // 경계 양쪽 3칸
  const plain = K.atrous(noisyImg, 4, { edgeStop: false }).at(-1);
  const stop = K.atrous(noisyImg, 4, { edgeStop: true }).at(-1);
  assert.ok(K.meanError(stop, truth, edge) < K.meanError(plain, truth, edge) * 0.4);
});

// 픽셀보다 촘촘한 울퉁불퉁 금속(파장 0.8칸)을 카메라가 프레임마다 0.13칸씩 옆으로 훑는다
function specRun(mode) {
  const A = 0.5, lambda = 0.8, n = 300;
  const frames = [];
  for (let f = 0; f < 30; f++) {
    const row = [];
    for (let x = 0; x < 64; x++) {
      const thetaH = 0.35 * (x - 32) / 32;
      row.push(K.specPixel(x + f * 0.13, A, lambda, thetaH, n, mode));
    }
    frames.push(row);
  }
  return frames;
}
const flicker = (frames) => {
  let s = 0, k = 0;
  for (let f = 1; f < frames.length; f++) for (let x = 0; x < frames[f].length; x++) { s += Math.abs(frames[f][x] - frames[f - 1][x]); k++; }
  return s / k;
};

test('shouldFlickerLessWhenSpecularWidenedByNormalVariance', () => {
  const point = flicker(specRun('point')), widened = flicker(specRun('toksvig'));
  assert.ok(widened < point * 0.25, `${widened} vs ${point}`);
});

test('shouldStayCloserToSupersampledSpecularWhenWidened', () => {
  const ref = specRun('reference');
  const err = (fr) => fr.flat().reduce((a, v, i) => a + Math.abs(v - ref.flat()[i]), 0) / fr.flat().length;
  assert.ok(err(specRun('toksvig')) < err(specRun('point')) * 0.5);
});

test('shouldAverageTwoByTwoTexelsForEachMipLevel', () => {
  // 4x4 체크무늬(한 칸 = 1텍셀) → 2x2 레벨은 모두 0.5, 1x1 레벨도 0.5
  const mips = K.buildMips(K.makeTexture(4, (u, v) => (u + v) % 2));
  assert.deepEqual(mips.map((m) => m.size), [4, 2, 1]);
  assert.deepEqual([...mips[1].data], [0.5, 0.5, 0.5, 0.5]);
  // 2텍셀 체크무늬는 2x2 레벨에서도 체크무늬가 남는다
  const big = K.buildMips(K.makeTexture(4, (u, v) => (Math.floor(u / 2) + Math.floor(v / 2)) % 2));
  assert.deepEqual([...big[1].data], [0, 1, 1, 0]);
});

test('shouldPickMipLevelAsLog2OfTexelFootprint', () => {
  assert.equal(K.mipLevel(1), 0);
  assert.equal(K.mipLevel(0.3), 0); // 확대될 때는 원본
  assert.equal(K.mipLevel(4), 2);
  assert.ok(Math.abs(K.mipLevel(6) - Math.log2(6)) < 1e-9);
});

// 바닥 원근: 지평선 아래 줄일수록 가깝다. 한 칸 = 8텍셀
const VIEW = { w: 64, horizon: 2, f: 48, h: 1.2, T: 8, camX: 0, camZ: 0 };
const checkerMips = K.buildMips(K.makeTexture(8, (u, v) => (Math.floor(u / 4) + Math.floor(v / 4)) % 2));
const row = (mips, y, mode, view) => Array.from({ length: view.w }, (_, x) => K.floorPixel(mips, x, y, view, mode));

test('shouldShimmerLessOnDistantFloorWhenMipmapped', () => {
  const change = (mode) => {
    let s = 0, k = 0, prev = null;
    for (let f = 0; f < 20; f++) {
      const view = { ...VIEW, camZ: f * 0.05 };
      const cur = [3, 4, 5, 6].flatMap((y) => row(checkerMips, y, mode, view));
      if (prev) cur.forEach((v, i) => { s += Math.abs(v - prev[i]); k++; });
      prev = cur;
    }
    return s / k;
  };
  assert.ok(change('mip') < change('none') * 0.3, `${change('mip')} vs ${change('none')}`);
});

test('shouldKeepDistantStripesSharperWhenAnisotropic', () => {
  // 바닥에 소실점 쪽으로 뻗은 줄무늬(가로 2텍셀마다 바뀜). 먼 줄은 세로로 크게 눌려 보인다.
  const stripes = K.buildMips(K.makeTexture(8, (u) => Math.floor(u / 2) % 2));
  const y = 10;
  const std = (a) => { const m = a.reduce((p, v) => p + v, 0) / a.length; return Math.sqrt(a.reduce((p, v) => p + (v - m) ** 2, 0) / a.length); };
  const iso = row(stripes, y, 'mip', VIEW), aniso = row(stripes, y, 'aniso', VIEW), ref = row(stripes, y, 'reference', VIEW);
  assert.ok(std(aniso) > std(iso) * 2, `${std(aniso)} vs ${std(iso)}`);
  const err = (a) => a.reduce((p, v, i) => p + Math.abs(v - ref[i]), 0) / a.length;
  assert.ok(err(aniso) < err(iso));
});

// 위쪽 막대 조명(x 20~44, y -8)과 공중 상자(x 26~38, y 10~13) 아래 바닥(y 24)
const SHADOW = { light: { x0: 20, x1: 44, y: -8 }, box: { x0: 26, x1: 38, y0: 10, y1: 13 }, k: 4 };

test('shouldSeeWholeLightOutsideShadowAndNoneUnderBoxCenter', () => {
  assert.equal(K.softShadow(2, 24, 0, SHADOW), 1);
  assert.equal(K.softShadow(32, 24, 0, { ...SHADOW, k: 64 }), 0);
});

test('shouldReduceFrameToFrameChangeWhenShadowSamplesAccumulated', () => {
  // 반그림자 칸 하나를 40프레임 동안 본다. OFF는 매 프레임 새 표본 4개, ON은 히스토리에 누적.
  const x = 22, y = 24;
  let hist = null, prevRaw = null, prevAcc = null, dRaw = 0, dAcc = 0;
  for (let f = 0; f < 40; f++) {
    const v = K.softShadow(x, y, f, SHADOW);
    const cur = K.makeFrame(1, 1); K.setColor(cur, 0, 0, [v, v, v]);
    hist = hist ? K.temporalStep(hist, cur, { alpha: 1 / 16 }) : K.startHistory(cur);
    const acc = hist.rgb[0];
    if (f > 0) { dRaw += Math.abs(v - prevRaw); dAcc += Math.abs(acc - prevAcc); }
    prevRaw = v; prevAcc = acc;
  }
  assert.ok(dRaw > 0.1 * 39, `raw ${dRaw}`);
  assert.ok(dAcc < dRaw * 0.2, `${dAcc} vs ${dRaw}`);
});

test('shouldRankEveryCellExactlyOnceInBlueNoiseMatrix', () => {
  const m = K.blueNoise(16, 3);
  assert.equal(m.length, 256);
  assert.deepEqual([...m].sort((a, b) => a - b), Array.from({ length: 256 }, (_, i) => i));
});

test('shouldKeepAverageBrightnessWhenDitheringToFourLevels', () => {
  const bn = K.blueNoise(16, 3);
  let sum = 0;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const q = K.dither(0.4, x, y, 'blue', bn);
    assert.ok([0, 1 / 3, 2 / 3, 1].some((l) => Math.abs(l - q) < 1e-9));
    sum += q;
  }
  assert.ok(Math.abs(sum / 1024 - 0.4) < 0.01);
  // 디더 없이 반올림하면 0.4는 전부 1/3이 된다 (띠)
  assert.equal(K.dither(0.4, 5, 7, 'none'), 1 / 3);
});

test('shouldHaveLowerBlockMeanVarianceWithBlueNoiseThanWhiteNoise', () => {
  const bn = K.blueNoise(16, 3);
  const blockVar = (mode) => {
    const means = [];
    for (let by = 0; by < 16; by++) for (let bx = 0; bx < 16; bx++) {
      let s = 0;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) s += K.dither(0.4, bx * 4 + i, by * 4 + j, mode, bn);
      means.push(s / 16);
    }
    const m = means.reduce((a, v) => a + v, 0) / means.length;
    return means.reduce((a, v) => a + (v - m) ** 2, 0) / means.length;
  };
  assert.ok(blockVar('blue') < blockVar('white') * 0.5, `${blockVar('blue')} vs ${blockVar('white')}`);
});
