import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/core/light-b.js';
import { rng } from '../src/engine/draw.js';

const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const variance = (a) => { const m = mean(a); return a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length; };
// 같은 추정을 trials번 되풀이한 결과 목록
const repeat = (trials, fn) => Array.from({ length: trials }, fn);

// ---------- 중요도 샘플링 ----------
test('shouldKeepSameAverageAsReferenceWithUniformAndImportanceSampling', () => {
  const scene = L.lampRoom();
  const p = { x: 30, y: 56 }, n = { x: 0, y: -1 };
  const ref = L.irradianceReference(scene, p, n);
  assert.ok(ref > 0);
  const r1 = rng(1), r2 = rng(2);
  const uni = mean(repeat(4000, () => L.estimateUniform(scene, p, n, 16, r1)));
  const imp = mean(repeat(4000, () => L.estimateImportance(scene, p, n, 16, r2)));
  assert.ok(Math.abs(uni - ref) / ref < 0.05, `uniform ${uni} vs ${ref}`);
  assert.ok(Math.abs(imp - ref) / ref < 0.02, `importance ${imp} vs ${ref}`);
});

test('shouldLowerVarianceWhenImportanceSamplingTowardLampAtSameRayCount', () => {
  const scene = L.lampRoom();
  const p = { x: 30, y: 56 }, n = { x: 0, y: -1 };
  const r1 = rng(3), r2 = rng(4);
  const vu = variance(repeat(2000, () => L.estimateUniform(scene, p, n, 16, r1)));
  const vi = variance(repeat(2000, () => L.estimateImportance(scene, p, n, 16, r2)));
  assert.ok(vi < vu / 5, `importance ${vi} vs uniform ${vu}`);
});

// ---------- 다음 이벤트 추정 ----------
test('shouldGiveZeroDirectLightBehindPartitionWithShadowRay', () => {
  const scene = L.lampRoom();
  const r = rng(5);
  for (let k = 0; k < 200; k++) assert.equal(L.directLightNee(scene, { x: 80, y: 56 }, { x: 0, y: -1 }, r).E, 0);
  const lit = mean(repeat(400, () => L.directLightNee(scene, { x: 30, y: 56 }, { x: 0, y: -1 }, r).E));
  assert.ok(lit > 0.5, `lit floor ${lit}`);
});

test('shouldMatchAverageButLowerVarianceWithNextEventEstimation', () => {
  const scene = L.lampRoom();
  const p = { x: 40, y: 56 }, n = { x: 0, y: -1 };
  const r1 = rng(6), r2 = rng(7);
  const off = repeat(20000, () => L.tracePath(scene, p, n, r1, { nee: false, maxDepth: 3 }).value);
  const on = repeat(20000, () => L.tracePath(scene, p, n, r2, { nee: true, maxDepth: 3 }).value);
  const mOff = mean(off), mOn = mean(on);
  assert.ok(Math.abs(mOff - mOn) / mOn < 0.05, `off ${mOff} vs on ${mOn}`);
  assert.ok(variance(on) < variance(off) / 4, `var on ${variance(on)} off ${variance(off)}`);
});

// ---------- 러시안 룰렛 ----------
const behind = { x: 80, y: 56 }, up = { x: 0, y: -1 };
const runPaths = (opt, seed, N = 20000) => { const r = rng(seed); return repeat(N, () => L.tracePath(L.lampRoom(), behind, up, r, { nee: true, ...opt })); };

test('shouldKeepBrightnessButShortenPathsWithRussianRoulette', () => {
  const fixed = runPaths({ maxDepth: 12 }, 8);
  // 데모와 같은 설정: 2번 튕긴 뒤로 매번 80% 확률로 계속, 살아남으면 1/0.8배
  const rr = runPaths({ roulette: { start: 2, mode: 'rr', q: 0.8 } }, 9);
  const mF = mean(fixed.map((q) => q.value)), mR = mean(rr.map((q) => q.value));
  assert.ok(Math.abs(mR - mF) / mF < 0.08, `rr ${mR} vs fixed ${mF}`);
  assert.ok(mean(rr.map((q) => q.bounces)) < mean(fixed.map((q) => q.bounces)) * 0.7);
  assert.ok(mean(rr.map((q) => q.rays)) < mean(fixed.map((q) => q.rays)) * 0.7);
});

test('shouldDarkenWhenCuttingPathsWithoutRouletteCompensation', () => {
  const fixed = runPaths({ maxDepth: 12 }, 10);
  const cut = runPaths({ roulette: { start: 2, mode: 'cut' } }, 11);
  const mF = mean(fixed.map((q) => q.value)), mC = mean(cut.map((q) => q.value));
  assert.ok(mC < mF * 0.6, `cut ${mC} vs fixed ${mF}`);
});

// ---------- ReSTIR ----------
test('shouldPickCandidateProportionalToWeightInReservoir', () => {
  const r = rng(12);
  const count = [0, 0, 0];
  for (let k = 0; k < 30000; k++) {
    const res = L.createReservoir();
    [1, 3, 6].forEach((w, i) => L.reservoirUpdate(res, i, w, r));
    count[res.y]++;
  }
  [0.1, 0.3, 0.6].forEach((p, i) => assert.ok(Math.abs(count[i] / 30000 - p) < 0.015, `${i}: ${count[i] / 30000}`));
});

test('shouldMatchAllLightSumOnAverageAndCutNoiseWithRisAtOneShadowRay', () => {
  const scene = L.manyLights();
  const px = 37;
  const ref = L.directReference(scene, px);
  assert.ok(ref > 0);
  const r1 = rng(13), r2 = rng(14);
  const uni = repeat(6000, () => L.estimateOneLight(scene, px, r1));
  const ris = repeat(6000, () => L.estimateRis(scene, px, 16, r2));
  assert.ok(Math.abs(mean(uni) - ref) / ref < 0.06, `uniform ${mean(uni)} vs ${ref}`);
  assert.ok(Math.abs(mean(ris) - ref) / ref < 0.03, `ris ${mean(ris)} vs ${ref}`);
  assert.ok(variance(ris) < variance(uni) / 3, `var ris ${variance(ris)} uni ${variance(uni)}`);
});

test('shouldLowerFloorErrorWithSpatialAndTemporalReuseAtOneShadowRayPerPixel', () => {
  const scene = L.manyLights();
  const pixels = L.floorPixels(scene, 64);
  const ref = pixels.map((x) => L.directReference(scene, x));
  const rmse = (est) => Math.sqrt(mean(est.map((v, i) => (v - ref[i]) ** 2))) / mean(ref);
  const r = rng(15);
  const uni = mean(repeat(10, () => rmse(pixels.map((x) => L.estimateOneLight(scene, x, r)))));
  const ris = mean(repeat(10, () => rmse(pixels.map((x) => L.estimateRis(scene, x, 16, r)))));
  // 처음 10프레임은 쌓이는 중이라 빼고, 그 뒤 50프레임의 평균 오차와 평균 밝기를 본다
  let prev = null, err = 0, avg = 0;
  for (let f = 0; f < 60; f++) {
    const fr = L.restirFrame(scene, pixels, prev, { M: 16, spatial: 3, temporal: true }, r);
    prev = fr.res;
    assert.equal(fr.shadowRays, pixels.length);
    if (f < 10) continue;
    err += rmse(fr.est) / 50;
    avg += mean(fr.est) / 50;
  }
  assert.ok(ris < uni / 1.3, `ris ${ris} uni ${uni}`);
  assert.ok(err < ris / 2, `reuse ${err} ris ${ris}`);
  // 가려진 샘플을 버리는 단순한 재사용은 조금 어두워지는 편향이 있다(긴 실행에서 약 -4%). 10% 안이면 통과.
  assert.ok(Math.abs(avg - mean(ref)) / mean(ref) < 0.1, `bias ${avg} vs ${mean(ref)}`);
});

// ---------- 격자 방 공통 ----------
// 20x12 작은 방: 테두리 벽(1칸), 천장에서 내려온 칸막이(x=8, y 1~7). 아래쪽은 트여 있다.
const smallRoomSpec = () => ({
  w: 20, h: 12,
  materials: [null, [0.8, 0.8, 0.8], [0.9, 0.1, 0.1]],
  rects: [
    { x: 0, y: 0, w: 20, h: 1, m: 1 }, { x: 0, y: 11, w: 20, h: 1, m: 1 },
    { x: 0, y: 0, w: 1, h: 12, m: 1 }, { x: 19, y: 0, w: 1, h: 12, m: 1 },
    { x: 8, y: 1, w: 1, h: 7, m: 1 },
  ],
});
const smallRoom = () => L.gridRoom(smallRoomSpec());

// ---------- DDGI ----------
test('shouldFollowMovingLampWhenProbesKeepUpdatingButNotWhenBaked', () => {
  const room = smallRoom();
  const lit = (lamp) => L.surfaceRadiance(room, L.lampDirect(room, lamp));
  const leftL = lit({ x: 4, y: 4, power: 4 }), rightL = lit({ x: 15, y: 4, power: 4 });
  const live = L.createProbes(room, 4), baked = L.createProbes(room, 4);
  for (let k = 0; k < 20; k++) { L.updateProbes(room, live, leftL, 16, 0.7, k); L.updateProbes(room, baked, leftL, 16, 0.7, k); }
  const pr = live.list.find((p) => p.x > 12 && p.y < 6); // 오른쪽 방 위쪽 프로브
  const pb = baked.list[live.list.indexOf(pr)];
  const before = pr.E[0];
  L.updateProbes(room, live, rightL, 16, 0.7, 20);
  const oneStep = pr.E[0];
  for (let k = 21; k < 40; k++) L.updateProbes(room, live, rightL, 16, 0.7, k);
  assert.ok(oneStep > before, 'starts to brighten');
  assert.ok(pr.E[0] > oneStep * 1.5, `keeps converging ${oneStep} -> ${pr.E[0]}`);
  assert.ok(pr.E[0] > pb.E[0] * 3, `live ${pr.E[0]} vs baked ${pb.E[0]}`);
});

test('shouldIgnoreProbeBehindWallWhenInterpolatingProbes', () => {
  const room = smallRoom();
  const probes = L.createProbes(room, 4);
  for (const p of probes.list) p.E = p.x > 8 ? [1, 1, 1] : [0, 0, 0]; // 칸막이 오른쪽 프로브만 밝다
  const leak = L.sampleProbes(room, probes, 7.5, 4, { visibility: false });
  const safe = L.sampleProbes(room, probes, 7.5, 4, { visibility: true });
  assert.ok(leak[0] > 0.2, `without visibility ${leak[0]}`);
  assert.equal(safe[0], 0);
  const open = L.sampleProbes(room, probes, 9, 9, { visibility: true }); // 칸막이 아래 트인 곳: 양쪽 다 보인다
  assert.ok(open[0] > 0 && open[0] < 1);
});

// ---------- 서펠 ----------
const floorHits = (room, x0, x1) => Array.from({ length: x1 - x0 + 1 }, (_, k) => room.idx(x0 + k, 11));

test('shouldSpawnSurfelOnlyWhereNoSurfelCoversTheHit', () => {
  const room = smallRoom();
  const Lr = L.surfaceRadiance(room, L.lampDirect(room, { x: 4, y: 4, power: 4 }));
  const cache = L.createSurfels(2);
  const r = rng(16);
  const first = L.observeSurfels(cache, room, Lr, floorHits(room, 1, 12), 2, r);
  assert.ok(first.spawned > 0 && first.spawned <= 4, `spawned ${first.spawned} for 12 hits`);
  const again = L.observeSurfels(cache, room, Lr, floorHits(room, 1, 12), 2, r);
  assert.equal(again.spawned, 0);
  assert.equal(again.rays, cache.list.length * 2);
});

test('shouldConvergeSurfelTowardReferenceAsSamplesAccumulate', () => {
  const room = smallRoom();
  const Lr = L.surfaceRadiance(room, L.lampDirect(room, { x: 4, y: 4, power: 4 }));
  const cache = L.createSurfels(2);
  const r = rng(17);
  const hits = floorHits(room, 10, 17);
  const err = () => mean(cache.list.map((s) => {
    const ref = L.gatherAt(room, Lr, s.x, s.y, s.n, 2048, 0, s.i)[0];
    return Math.abs(L.surfelValue(s)[0] - ref);
  }));
  L.observeSurfels(cache, room, Lr, hits, 2, r);
  const e1 = err();
  for (let k = 0; k < 60; k++) L.observeSurfels(cache, room, Lr, hits, 2, r);
  const e60 = err();
  assert.ok(e60 < e1 / 3, `error ${e1} -> ${e60}`);
});

// ---------- 복셀 GI ----------
test('shouldStoreAverageOpacityAndLightPerVoxel', () => {
  const room = smallRoom();
  const Lr = L.surfaceRadiance(room, L.lampDirect(room, { x: 4, y: 4, power: 4 }));
  const vox = L.voxelize(room, Lr, 4);
  assert.equal(vox.vw, 5); assert.equal(vox.vh, 3);
  const v = 1 * vox.vw + 2; // 칸 x 8~11, y 4~7: 칸막이 칸 4개 / 16개
  assert.equal(vox.alpha[v], 4 / 16);
  let sum = 0;
  for (let y = 4; y < 8; y++) sum += Lr[room.idx(8, y) * 3];
  assert.ok(Math.abs(vox.rad[v * 3] - sum / 4) < 1e-6);
});

test('shouldLeakLightThroughThinWallWithCoarseVoxels', () => {
  const room = smallRoom();
  const Lr = L.surfaceRadiance(room, L.lampDirect(room, { x: 4, y: 4, power: 4 }));
  const p = { x: 9.5, y: 3.5 }; // 칸막이 바로 오른쪽(전등이 직접 안 닿는 쪽)
  const ref = L.gatherAt(room, Lr, p.x, p.y, null, 512)[0];
  const fine = L.voxelGather(L.voxelize(room, Lr, 1), p.x, p.y, null, 512).rgb[0];
  const coarse = L.voxelGather(L.voxelize(room, Lr, 4), p.x, p.y, null, 512).rgb[0];
  assert.ok(Math.abs(fine - ref) / ref < 0.25, `fine ${fine} vs ref ${ref}`);
  assert.ok(coarse > fine * 1.5, `coarse ${coarse} vs fine ${fine}`);
});

// ---------- SSGI ----------
test('shouldLoseRedBounceWhenRedWallLeavesScreenWithSsgi', () => {
  // smallRoom의 왼쪽 벽을 빨간 재질(2)로
  const room = L.gridRoom({ ...smallRoomSpec(), rects: [...smallRoomSpec().rects, { x: 0, y: 0, w: 1, h: 12, m: 2 }] });
  const Lr = L.surfaceRadiance(room, L.lampDirect(room, { x: 4, y: 4, power: 4 }));
  const p = { x: 5.5, y: 9.5 };
  const world = L.gatherAt(room, Lr, p.x, p.y, null, 256);
  const seen = L.ssgiAt(room, Lr, p.x, p.y, null, 256, { x0: 0, y0: 0, x1: 12, y1: 12 });
  const cut = L.ssgiAt(room, Lr, p.x, p.y, null, 256, { x0: 3, y0: 0, x1: 15, y1: 12 });
  const redness = (c) => c[0] - c[1];
  assert.ok(redness(world) > 0.05, `world red ${redness(world)}`);
  assert.ok(Math.abs(redness(seen) - redness(world)) < 1e-6, 'wall on screen: same as world');
  assert.ok(redness(cut) < redness(world) * 0.1, `off screen red ${redness(cut)}`);
});
