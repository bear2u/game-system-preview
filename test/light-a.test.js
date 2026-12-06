import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRoom, directLight, solveGI, mixSrgb, mixLinear, present, createPathTracer, createIrradianceCache, pbrSpecular, createBvhScene, bruteForceTrace, traceReflection } from '../src/core/light-a.js';

// 12x10 작은 방: 테두리 벽, 왼쪽 벽 위쪽에 창문, 천장에 매달린 칸막이
const tinyRoom = () => createRoom({
  w: 12, h: 10,
  materials: [null, [0.7, 0.7, 0.7], [0.8, 0.2, 0.2]],
  rects: [
    { x: 0, y: 0, w: 12, h: 1, m: 1 }, { x: 0, y: 9, w: 12, h: 1, m: 2 },
    { x: 0, y: 0, w: 1, h: 2, m: 1 }, { x: 0, y: 5, w: 1, h: 5, m: 1 },
    { x: 11, y: 0, w: 1, h: 10, m: 1 }, { x: 7, y: 0, w: 1, h: 6, m: 1 },
  ],
  sun: { x: -1, y: -0.9 },
});

test('shouldLightOnlyCellsThatSeeTheSunWithDirectLight', () => {
  const room = tinyRoom();
  const E = directLight(room);
  assert.equal(E[room.idx(2, 4)], 1); // 창문 바로 안쪽 빛줄기
  assert.equal(E[room.idx(9, 7)], 0); // 칸막이 뒤
  assert.equal(E[room.idx(1, 7)], 0); // 창문 아래 벽 그늘
});

test('shouldBrightenShadowedCellWhenAddingOneBounce', () => {
  const room = tinyRoom();
  const direct = solveGI(room, { bounces: 0, rays: 32 });
  const gi = solveGI(room, { bounces: 1, rays: 32 });
  const i = room.idx(9, 7);
  assert.equal(direct.total[i * 3], 0);
  assert.ok(gi.total[i * 3] > 0.01, `간접광 ${gi.total[i * 3]}`);
  assert.equal(gi.total[room.idx(2, 4) * 3] >= 1, true); // 직접광은 그대로 남는다
});

test('shouldKeepMidpointBrightWhenMixingInLinearSpace', () => {
  // 빨강과 초록을 반씩: sRGB 숫자 그대로 섞으면 128(어두운 흙색), 선형으로 바꿔 섞으면 188
  assert.deepEqual(mixSrgb([255, 0, 0], [0, 255, 0], 0.5), [128, 128, 0]);
  assert.deepEqual(mixLinear([255, 0, 0], [0, 255, 0], 0.5), [188, 188, 0]);
  assert.deepEqual(mixLinear([0, 0, 0], [255, 255, 255], 0), [0, 0, 0]);
});

test('shouldKeepBrightSkyDetailWhenStoringHdrAndToneMapping', () => {
  const sky = 4, cloud = 16, room = 0.05;
  // 8비트(0~1) 버퍼에 담으면 1을 넘는 하늘과 구름이 둘 다 1로 잘려, 노출을 낮춰도 같은 회색이다
  assert.equal(present(sky, { hdr: false, exposure: 1 / 16 }), present(cloud, { hdr: false, exposure: 1 / 16 }));
  assert.notEqual(present(sky, { hdr: true, exposure: 1 / 16 }), present(cloud, { hdr: true, exposure: 1 / 16 }));
  // HDR + 톤 매핑은 같은 노출에서 하늘이 하얗게 날아가지 않고 실내도 보인다
  assert.ok(present(sky, { hdr: true, exposure: 1 }) < 255);
  assert.ok(present(room, { hdr: true, exposure: 1 }) > 40);
  assert.equal(present(sky, { hdr: false, exposure: 1 }), 255);
});

const meanIndirect = (gi, k) => {
  let s = 0;
  for (let i = 0; i < gi.direct.length; i++) s += gi.steps[k][i * 3 + 1] - gi.direct[i];
  return s / gi.direct.length;
};

test('shouldAddLessLightWithEachExtraBounce', () => {
  const gi = solveGI(tinyRoom(), { bounces: 4, rays: 32 });
  const m = [0, 1, 2, 3, 4].map((k) => meanIndirect(gi, k));
  for (let k = 1; k <= 4; k++) assert.ok(m[k] > m[k - 1], `튕김 ${k}: ${m[k]} > ${m[k - 1]}`);
  for (let k = 2; k <= 4; k++) assert.ok(m[k] - m[k - 1] < m[k - 1] - m[k - 2], `늘어나는 양이 줄어야 함 (${k})`);
});

test('shouldTintShadowedCeilingWithRugColorAfterBounces', () => {
  const room = tinyRoom();
  const gi = solveGI(room, { bounces: 2, rays: 32 });
  const i = room.idx(4, 0); // 해가 닿지 않는 천장 표면, 빛은 빨간 바닥에서 튕겨 옴
  assert.equal(gi.direct[i], 0);
  const [r, g] = [gi.total[i * 3], gi.total[i * 3 + 1]];
  assert.ok(r > 0 && r > 2 * g, `r ${r} g ${g}`);
});

// 결정론 난수 (테스트용)
const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

test('shouldReduceNoiseWhenPathTracingWithMoreSamples', () => {
  const pt = createPathTracer(tinyRoom(), { depth: 3, rand: seeded(7) });
  pt.addSamples(4);
  const at4 = pt.noise();
  pt.addSamples(60);
  const at64 = pt.noise();
  assert.equal(pt.spp, 64);
  assert.ok(at4 > 0);
  assert.ok(at64 < at4 / 2, `노이즈 4샘플 ${at4} → 64샘플 ${at64}`);
});

test('shouldReuseNearbyCacheRecordInsteadOfTracingRays', () => {
  let calls = 0;
  const cache = createIrradianceCache({ radius: 3, raysPerRecord: 16, compute: (x) => { calls++; return [x, x, x]; } });
  const a = cache.query(10, 10);
  assert.equal(a.reused, false);
  const b = cache.query(11, 10);
  assert.equal(b.reused, true);
  assert.equal(calls, 1);
  cache.query(20, 10); // 반경 밖이면 새로 계산해 저장
  assert.equal(calls, 2);
  assert.equal(cache.records.length, 2);
  assert.equal(cache.rays, 32);
});

test('shouldBlendNearbyRecordsByDistanceWhenReusingCache', () => {
  const cache = createIrradianceCache({ radius: 3, raysPerRecord: 16, compute: (x) => [x / 4, 0, 0] });
  cache.query(0, 0); cache.query(4, 0);
  const mid = cache.query(2, 0);
  assert.equal(mid.used.length, 2);
  assert.ok(Math.abs(mid.value[0] - 0.5) < 1e-6);
  const nearLeft = cache.query(1.5, 0);
  assert.ok(nearLeft.value[0] < 0.5 && nearLeft.value[0] > 0);
});

const unit = (x, y, z) => { const l = Math.hypot(x, y, z); return { x: x / l, y: y / l, z: z / l }; };

test('shouldTintHighlightWithBaseColorWhenMetallicButKeepItWhiteForPlastic', () => {
  const n = unit(0, 0, 1), v = n, l = n; // 거울 방향 정면 하이라이트
  const copper = [0.95, 0.64, 0.54], red = [0.8, 0.05, 0.05];
  const metal = pbrSpecular({ n, v, l, base: copper, metallic: 1, roughness: 0.3 });
  const plastic = pbrSpecular({ n, v, l, base: red, metallic: 0, roughness: 0.3 });
  assert.ok(Math.abs(metal[1] / metal[0] - 0.64 / 0.95) < 0.01, `금속 하이라이트 ${metal}`);
  assert.ok(Math.abs(plastic[0] - plastic[2]) < 1e-9, `플라스틱 하이라이트 ${plastic}`);
  assert.ok(metal[0] > plastic[0] * 5);
});

test('shouldSpreadAndDimHighlightWhenRougher', () => {
  const n = unit(0, 0, 1), v = n;
  const at = (deg, roughness) => {
    const a = (deg * Math.PI) / 180;
    return pbrSpecular({ n, v, l: unit(Math.sin(a), 0, Math.cos(a)), base: [1, 1, 1], metallic: 0, roughness })[0];
  };
  assert.ok(at(0, 0.8) < at(0, 0.2) / 5, '정면 최고 밝기는 거칠수록 낮다');
  assert.ok(at(40, 0.8) > at(40, 0.2) * 5, '비껴간 방향은 거칠수록 밝다');
});

// 물건 30개(물건마다 상자 1~3개)를 흩어 놓은 2D 장면
function forest(seed = 3) {
  const r = seeded(seed);
  const objects = [];
  for (let k = 0; k < 30; k++) {
    const parts = [{ x0: 0, y0: 0, x1: 4, y1: 10 }];
    if (k % 3 !== 0) parts.push({ x0: -4, y0: -8, x1: 8, y1: 0 });
    if (k % 3 === 2) parts.push({ x0: -2, y0: -14, x1: 6, y1: -8 });
    objects.push({ parts, pos: { x: 10 + r() * 280, y: 30 + r() * 120 } });
  }
  return createBvhScene(objects);
}
const rayDirs = (n) => Array.from({ length: n }, (_, k) => { const a = -0.6 + (1.2 * k) / (n - 1); return { x: Math.cos(a), y: Math.sin(a) }; });

test('shouldFindSameNearestHitWithBvhAsBruteForce', () => {
  const scene = forest();
  for (const d of rayDirs(25)) {
    const a = scene.trace({ x: 0, y: 90 }, d), b = bruteForceTrace(scene, { x: 0, y: 90 }, d);
    assert.equal(a.t, b.t);
  }
});

test('shouldTestFewerBoxesWithBvhThanBruteForce', () => {
  const scene = forest();
  let bvh = 0, brute = 0;
  for (const d of rayDirs(25)) {
    bvh += scene.trace({ x: 0, y: 90 }, d).tests;
    brute += bruteForceTrace(scene, { x: 0, y: 90 }, d).tests;
  }
  assert.equal(brute, 25 * 60);
  assert.ok(bvh < brute / 2, `BVH ${bvh} / 전부 ${brute}`);
});

test('shouldHitMovedObjectByRebuildingOnlyTlas', () => {
  const scene = createBvhScene([
    { parts: [{ x0: 0, y0: 0, x1: 4, y1: 4 }], pos: { x: 50, y: 0 } },
    { parts: [{ x0: 0, y0: 0, x1: 4, y1: 4 }, { x0: 4, y0: 0, x1: 8, y1: 2 }], pos: { x: 100, y: 40 } },
  ]);
  const blas = scene.objects[1].blas;
  assert.equal(scene.trace({ x: 0, y: 2 }, { x: 1, y: 0 }).t, 50);
  scene.move(1, { x: 20, y: 0 }); // 두 번째 물건이 광선 앞으로 들어온다
  const hit = scene.trace({ x: 0, y: 2 }, { x: 1, y: 0 });
  assert.equal(hit.t, 20);
  assert.equal(hit.obj.id, 1);
  assert.equal(scene.objects[1].blas, blas); // BLAS는 그대로
  assert.equal(scene.blasBuilds, 2);
  assert.equal(scene.tlasBuilds, 2);
});

test('shouldMissOffscreenObjectWithScreenSpaceButHitWithRayQuery', () => {
  // 카메라는 (0,0)에서 오른쪽 아래(0.3~1.3 rad)만 본다. 등불은 카메라 위쪽 화면 밖에 있다.
  const view = { eye: { x: 0, y: 0 }, a0: 0.3, a1: 1.3 };
  const lantern = { x0: 40, y0: -30, x1: 50, y1: -20 };
  const crate = { x0: 40, y0: 30, x1: 50, y1: 40 };
  const up = { x: 0.6, y: -0.8 };
  const fromFloor = { x: 20, y: 10 };
  assert.equal(traceReflection(fromFloor, up, [lantern, crate], view, 'screen').obj, null);
  assert.equal(traceReflection(fromFloor, up, [lantern, crate], view, 'ray').obj, lantern);
  // 화면 안에 있는 상자는 둘 다 찾는다
  const right = { x: 1, y: 0.6 };
  assert.equal(traceReflection({ x: 30, y: 30 }, right, [lantern, crate], view, 'screen').obj, crate);
  assert.equal(traceReflection({ x: 30, y: 30 }, right, [lantern, crate], view, 'ray').obj, crate);
});

test('shouldApproachGatheredLightWhenPathTracingWithManySamples', () => {
  const room = tinyRoom();
  const ref = solveGI(room, { bounces: 3, rays: 256 }).total;
  const pt = createPathTracer(room, { depth: 3, rand: seeded(5) });
  const err = () => {
    const m = pt.mean();
    let e = 0, n = 0;
    for (let i = 0; i < room.w * room.h; i++) if (!room.solid[i] || room.normal[i]) { e += (m[i * 3] - ref[i * 3]) ** 2; n++; }
    return Math.sqrt(e / n);
  };
  pt.addSamples(4);
  const e4 = err();
  pt.addSamples(1020);
  const e1024 = err();
  assert.ok(e1024 < e4 / 4 && e1024 < 0.01, `오차 4샘플 ${e4} → 1024샘플 ${e1024}`);
});
