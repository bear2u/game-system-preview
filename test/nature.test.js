import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../src/core/nature.js';
import { rng } from '../src/engine/draw.js';

const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

// 절차적 산포: 포아송 디스크는 모든 쌍이 최소 거리 r 이상 떨어진다
test('shouldKeepEveryPairAtLeastMinDistanceWithPoissonDisk', () => {
  const pts = N.poissonDisk(200, 120, 14, rng(3));
  assert.ok(pts.length > 40, `점 ${pts.length}개`);
  assert.ok(N.minDistance(pts) >= 14);
  for (const p of pts) assert.ok(p.x >= 0 && p.x < 200 && p.y >= 0 && p.y < 120);
});

test('shouldClumpAndOverlapWithUniformRandomOfSameCount', () => {
  const pd = N.poissonDisk(200, 120, 14, rng(3));
  const rnd = N.scatterRandom(pd.length, 200, 120, rng(3));
  assert.equal(rnd.length, pd.length);
  assert.equal(N.countClosePairs(pd, 14), 0);
  assert.ok(N.countClosePairs(rnd, 14) > 5, `가까운 쌍 ${N.countClosePairs(rnd, 14)}`);
  assert.ok(N.minDistance(rnd) < 5);
});

// 바람 애니메이션: 나무 = 줄기 1 + 가지 + 가지마다 잎
const TREE = {
  base: { x: 0, y: 0 }, trunkLen: 60,
  branches: [
    { at: 0.6, ang: -0.8, len: 30, leaves: [{ at: 0.5, ang: -0.5, len: 6 }, { at: 1, ang: 0.4, len: 6 }] },
    { at: 0.8, ang: 0.7, len: 26, leaves: [{ at: 0.7, ang: 0.3, len: 6 }] },
  ],
};
const WIND = { amp: [0.04, 0.12, 0.45], freq: [0.35, 0.9, 2.6], rigidAmp: 0.1 };

test('shouldKeepShapeRigidWhenWholeTreeSwaysAsOne', () => {
  const dist = (t) => {
    const p = N.poseTree(TREE, t, WIND, 'rigid');
    const a = p.leaves[0], b = p.leaves[2];
    return Math.hypot(a.x1 - b.x1, a.y1 - b.y1);
  };
  const d0 = dist(0);
  for (let t = 0; t < 6; t += 0.37) assert.ok(near(dist(t), d0, 1e-9));
  // 그래도 나무 전체는 움직인다
  assert.ok(Math.abs(N.poseTree(TREE, 1.1, WIND, 'rigid').trunk.x1 - N.poseTree(TREE, 0, WIND, 'rigid').trunk.x1) > 1);
});

test('shouldSwayLeafMoreThanBranchMoreThanStemInLayeredWind', () => {
  // 각 단계가 부모에 대해 얼마나 돌아가는지(로컬 흔들림)의 최대 폭을 잰다
  const rest = N.poseTree(TREE, 0, { amp: [0, 0, 0], freq: WIND.freq }, 'layered');
  let stem = 0, branch = 0, leaf = 0;
  for (let t = 0; t < 8; t += 0.01) {
    const p = N.poseTree(TREE, t, WIND, 'layered');
    stem = Math.max(stem, Math.abs(p.trunk.ang - rest.trunk.ang));
    branch = Math.max(branch, Math.abs(p.branches[0].ang - p.trunk.ang - (rest.branches[0].ang - rest.trunk.ang)));
    leaf = Math.max(leaf, Math.abs(p.leaves[0].ang - p.branches[0].ang - (rest.leaves[0].ang - rest.branches[0].ang)));
  }
  assert.ok(stem < branch && branch < leaf, `줄기 ${stem} 가지 ${branch} 잎 ${leaf}`);
  // 잎마다 위상이 달라 같은 순간에 서로 다른 각도로 흔들린다
  const p = N.poseTree(TREE, 0.3, WIND, 'layered');
  const loc = (i) => p.leaves[i].ang - p.branches[p.leaves[i].branch].ang - TREE.branches[p.leaves[i].branch].leaves[i === 2 ? 0 : i].ang;
  assert.ok(Math.abs(loc(0) - loc(1)) > 0.05);
});

// 풀 잎: 주인공 반경 안 가닥은 바깥쪽으로 눕고, 주인공이 떠나면 천천히 회복한다
const GRASS = { interact: true, radius: 14, maxBend: 1.2, pushRate: 0.35, recoverRate: 0.04 };

test('shouldBendBladeAwayFromHeroWithinRadius', () => {
  const blades = [{ x: 95, ang: 0 }, { x: 106, ang: 0 }, { x: 200, ang: 0 }];
  for (let i = 0; i < 10; i++) N.stepGrass(blades, 100, GRASS);
  assert.ok(blades[0].ang < -0.3, `왼쪽 가닥 ${blades[0].ang}`);
  assert.ok(blades[1].ang > 0.3, `오른쪽 가닥 ${blades[1].ang}`);
  assert.equal(blades[2].ang, 0);
});

test('shouldRecoverBladeSlowlyAfterHeroLeaves', () => {
  const blades = [{ x: 106, ang: 0 }];
  for (let i = 0; i < 10; i++) N.stepGrass(blades, 100, GRASS);
  const bent = blades[0].ang;
  for (let i = 0; i < 5; i++) N.stepGrass(blades, 300, GRASS);
  assert.ok(blades[0].ang > bent * 0.7, '바로 튀어 오르지 않는다');
  for (let i = 0; i < 115; i++) N.stepGrass(blades, 300, GRASS);
  assert.ok(Math.abs(blades[0].ang) < 0.05, `120프레임 뒤 ${blades[0].ang}`);
});

// 낙엽: 흔들리며(좌우로 오가며) 떨어지는 잎 vs 직선 낙하
const LEAF = { fall: 1.0, swing: 1.6, omega: 0.09, wind: 0.1, ground: 150 };

test('shouldSwaySideToSideAndFallSlowerInFlutterMode', () => {
  const fall = (mode) => {
    const l = N.makeLeaf(100, 0, 0.5);
    let flips = 0, lastVx = 0, minX = 100, maxX = 100, steps = 0;
    while (!l.landed && steps < 2000) {
      N.stepLeaf(l, { ...LEAF, mode });
      if (l.vx * lastVx < 0) flips++;
      if (l.vx !== 0) lastVx = l.vx;
      minX = Math.min(minX, l.x); maxX = Math.max(maxX, l.x); steps++;
    }
    return { flips, range: maxX - minX, steps };
  };
  const straight = fall('straight'), flutter = fall('flutter');
  assert.equal(straight.range, 0);
  assert.equal(straight.steps, 150);
  assert.ok(flutter.flips >= 2, `방향 바뀜 ${flutter.flips}`);
  assert.ok(flutter.range > 15, `좌우 폭 ${flutter.range}`);
  assert.ok(flutter.steps > straight.steps * 1.2, `낙하 프레임 ${flutter.steps}`);
});

test('shouldStayWhereItLandedAfterTouchingGround', () => {
  const l = N.makeLeaf(100, 140, 1.2);
  for (let i = 0; i < 40; i++) N.stepLeaf(l, { ...LEAF, mode: 'flutter' });
  assert.ok(l.landed && l.y === 150);
  const x = l.x;
  for (let i = 0; i < 40; i++) N.stepLeaf(l, { ...LEAF, mode: 'flutter' });
  assert.equal(l.x, x);
  assert.equal(l.y, 150);
});

// 나무 성장: L-시스템 문자열 재작성
test('shouldRewriteEverySymbolInParallelEachGeneration', () => {
  const rules = { X: 'F[+X][-X]FX', F: 'FF' };
  assert.equal(N.lsystem('X', rules, 0), 'X');
  assert.equal(N.lsystem('X', rules, 1), 'F[+X][-X]FX');
  assert.equal(N.lsystem('X', rules, 2), 'FF[+F[+X][-X]FX][-F[+X][-X]FX]FFF[+X][-X]FX');
  // 기호 없는 규칙(+, -, [, ])은 그대로 남는다
  assert.equal(N.lsystem('+F-', { F: 'FF' }, 2), '+FFFF-');
});

test('shouldDrawOneSegmentPerFAndReturnToSavedPointAfterBracket', () => {
  const segs = N.turtle('F[+F]F', { angle: Math.PI / 2, len: 10 });
  assert.equal(segs.length, 3);
  const r = (v) => Math.round(v * 1e6) / 1e6 + 0;
  assert.deepEqual(segs.map((s) => [r(s.x0), r(s.y0), r(s.x1), r(s.y1)]), [[0, 0, 0, -10], [0, -10, 10, -10], [0, -10, 0, -20]]);
  assert.equal(segs[1].depth, 1);
});

// 나무 성장: 공간 식민화
const SC = { influence: 50, kill: 5, step: 3 };

test('shouldGrowTowardAttractorsAndRemoveReachedOnes', () => {
  const st = N.createColonizer({ x: 0, y: 0 }, [{ x: 0, y: -30 }, { x: 20, y: -30 }]);
  assert.equal(N.stepColonize(st, SC), 1);
  const n = st.nodes[1];
  assert.equal(n.parent, 0);
  assert.ok(n.x > 0 && n.y < 0, `새 마디 ${n.x},${n.y}`);
  assert.ok(near(Math.hypot(n.x, n.y), 3));
  for (let i = 0; i < 40; i++) N.stepColonize(st, SC);
  assert.equal(st.attractors.length, 0);
  assert.ok(st.nodes.length > 8);
});

test('shouldGrowTrunkUpwardUntilAttractorsAreInRange', () => {
  const st = N.createColonizer({ x: 0, y: 0 }, [{ x: 0, y: -200 }]);
  N.stepColonize(st, SC);
  assert.ok(near(st.nodes[1].x, 0) && near(st.nodes[1].y, -3));
});

// 생물군계: 높이·습도 규칙 하나로 지면·식물·밀도가 한 묶음으로 정해진다
test('shouldPickBiomeBundleFromHeightAndMoisture', () => {
  assert.equal(N.biomeAt(0.2, 0.9).name, '물');
  assert.equal(N.biomeAt(0.9, 0.5).name, '설원');
  const desert = N.biomeAt(0.55, 0.1), grass = N.biomeAt(0.55, 0.5), forest = N.biomeAt(0.55, 0.9);
  assert.deepEqual([desert.name, grass.name, forest.name], ['사막', '초원', '숲']);
  // 같은 높이라도 습도에 따라 지면색·식물·밀도가 함께 바뀐다
  assert.deepEqual([desert.plant, grass.plant, forest.plant], ['선인장', '풀', '나무']);
  assert.ok(desert.density < grass.density && grass.density < forest.density);
  assert.notEqual(desert.ground.join(), forest.ground.join());
  assert.equal(N.biomeAt(0.2, 0.9).plant, null);
});

test('shouldMakeSmoothDeterministicNoiseBetweenZeroAndOne', () => {
  const a = N.fbm(rng(4), 8), b = N.fbm(rng(4), 8);
  let maxStep = 0, lo = 1, hi = 0;
  for (let y = 0; y < 1; y += 0.01) for (let x = 0; x < 1; x += 0.01) {
    const v = a(x, y);
    assert.equal(v, b(x, y));
    lo = Math.min(lo, v); hi = Math.max(hi, v);
    maxStep = Math.max(maxStep, Math.abs(a(x + 0.01, y) - v));
  }
  assert.ok(lo >= 0 && hi <= 1 && hi - lo > 0.4, `범위 ${lo}~${hi}`);
  // smoothstep 기울기 최대 1.5 → (2×8 + 16)/3 × 1.5 × 0.01 = 0.16 이하 (계단 없이 이어짐)
  assert.ok(maxStep <= 0.16, `이웃 차이 ${maxStep}`);
});

// 나뭇잎 반투명: 역광(잎 뒤에서 오는 빛)은 반투명일 때만 잎을 통과해 앞면을 밝힌다
const LEAFL = { sigma: 0.04 };

test('shouldGoDarkWhenBacklitWithoutTranslucency', () => {
  const off = N.leafShade({ ndotl: -0.8, vdotl: -0.9, thickness: 0 }, { ...LEAFL, translucency: 0 });
  assert.equal(off.diffuse, 0);
  assert.equal(off.transmit, 0);
  // 앞에서 비추는 빛은 반투명과 상관없이 같다
  const a = N.leafShade({ ndotl: 0.7, vdotl: 0.9, thickness: 10 }, { ...LEAFL, translucency: 0 });
  const b = N.leafShade({ ndotl: 0.7, vdotl: 0.9, thickness: 10 }, { ...LEAFL, translucency: 0.8 });
  assert.deepEqual(a, b);
  assert.ok(near(a.diffuse, 0.7));
});

test('shouldGlowWhenBacklitAndPassLessLightThroughThickerFoliage', () => {
  const p = { ...LEAFL, translucency: 0.8 };
  const edge = N.leafShade({ ndotl: -0.8, vdotl: -0.95, thickness: 2 }, p);
  const core = N.leafShade({ ndotl: -0.8, vdotl: -0.95, thickness: 40 }, p);
  assert.ok(edge.transmit > 0.5, `가장자리 ${edge.transmit}`);
  assert.ok(core.transmit < edge.transmit * 0.25, `안쪽 ${core.transmit}`);
  // 해를 정면으로 마주 볼수록(역광) 더 밝게 비친다
  const side = N.leafShade({ ndotl: -0.8, vdotl: -0.2, thickness: 2 }, p);
  assert.ok(side.transmit < edge.transmit);
});

// 지형 블렌딩: 바위 픽셀이 지면에서 얼마나 위에 있는지(d)로 지형 색을 섞는다
test('shouldBlendFullyToTerrainAtGroundAndFadeOutAboveBlendHeight', () => {
  assert.equal(N.terrainBlend(0, 10), 1);
  assert.equal(N.terrainBlend(-3, 10), 1);
  assert.equal(N.terrainBlend(10, 10), 0);
  assert.equal(N.terrainBlend(25, 10), 0);
  let prev = 1;
  for (let d = 0; d <= 10; d += 0.5) { const w = N.terrainBlend(d, 10); assert.ok(w <= prev); prev = w; }
  assert.ok(near(N.terrainBlend(5, 10), 0.5));
  // 블렌드 높이 0이면 섞지 않는다(지면 위는 전부 바위색)
  assert.equal(N.terrainBlend(0.5, 0), 0);
});

test('shouldCountGapBetweenFlatRockBottomAndSlopedGround', () => {
  // 바위 밑면 y=100(x 0~9), 지면은 오른쪽으로 내려감 y=100+x → 틈 0+1+…+9 = 45px
  assert.equal(N.gapUnder((x) => 100, (x) => 100 + x, 0, 10), 45);
  // 지면이 밑면보다 높으면(파묻힘) 틈이 아니다
  assert.equal(N.gapUnder((x) => 100, (x) => 95, 0, 10), 0);
});

// 침식: 높이맵에 물방울 하나를 굴려 내리막을 따라 깎고, 느려지면 쌓는다
const EROSION = { inertia: 0.05, capacity: 4, minSlope: 0.01, erode: 0.3, deposit: 0.3, evaporate: 0.02, gravity: 4, maxSteps: 40 };
const plane = (w, h, f) => { const m = new Float64Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m[y * w + x] = f(x, y); return m; };

test('shouldRollDropletDownhillAndCarveAlongItsPath', () => {
  const w = 30, h = 20;
  const map = plane(w, h, (x) => 1 - x * 0.02);
  const before = Float64Array.from(map);
  const r = N.erodeDroplet(map, w, h, 3.5, 10.5, EROSION);
  assert.ok(r.path.length > 5);
  for (let i = 1; i < r.path.length; i++) assert.ok(r.path[i].x > r.path[i - 1].x, '내리막(+x)으로만 간다');
  assert.ok(r.eroded > 0);
  // 지나간 줄(y=10~11)이 깎여 처음보다 낮다
  let carved = 0;
  for (let x = 4; x < 20; x++) carved += before[10 * w + x] - map[10 * w + x];
  assert.ok(carved > 0, `깎인 양 ${carved}`);
});

test('shouldConserveSoilAsErodedMinusDepositedEqualsCarriedAway', () => {
  const w = 30, h = 20;
  const map = plane(w, h, (x, y) => 1 - x * 0.02 + Math.sin(y * 0.7) * 0.03);
  const sum = (m) => m.reduce((a, v) => a + v, 0);
  const before = sum(map);
  const r = N.erodeDroplet(map, w, h, 3.2, 7.7, EROSION);
  assert.ok(near(r.eroded - r.deposited, r.sediment, 1e-9));
  assert.ok(near(before - sum(map), r.sediment, 1e-9));
});

test('shouldDepositSedimentWhenDropletRunsIntoBasin', () => {
  // 오른쪽으로 내려가다 x=15에서 바닥, 다시 오르막인 골짜기
  const w = 30, h = 12;
  const map = plane(w, h, (x) => Math.abs(x - 15) * 0.03);
  const before = Float64Array.from(map);
  const r = N.erodeDroplet(map, w, h, 2.5, 5.5, EROSION);
  assert.ok(r.deposited > 0, `쌓인 양 ${r.deposited}`);
  let raised = 0;
  for (let y = 4; y < 8; y++) for (let x = 13; x < 18; x++) raised += map[y * w + x] - before[y * w + x];
  assert.ok(raised > 0, `골짜기 바닥이 높아짐 ${raised}`);
});
