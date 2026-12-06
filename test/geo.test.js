import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/geo.js';

// 천: 4열 x 5행 격자, 간격 10, 맨 윗줄을 앵커에 고정
const pinTop = (cl, ax, ay) => Array.from({ length: cl.cols }, (_, c) => ({ i: c, x: ax + c * 10, y: ay }));

test('shouldKeepPinnedPointsAtAnchorWhenClothStepped', () => {
  const cl = G.createCloth({ cols: 4, rows: 5, spacing: 10, x: 0, y: 0 });
  for (let f = 0; f < 30; f++) G.stepCloth(cl, { pins: pinTop(cl, f * 2, 5) });
  for (let c = 0; c < 4; c++) {
    assert.equal(cl.pts[c].x, 29 * 2 + c * 10);
    assert.equal(cl.pts[c].y, 5);
  }
});

const bottomAvgX = (cl) => cl.pts.slice(-cl.cols).reduce((a, p) => a + p.x, 0) / cl.cols;

test('shouldBlowClothDownwindWhenAnchorStill', () => {
  const calm = G.createCloth({ cols: 4, rows: 5, spacing: 10 });
  const windy = G.createCloth({ cols: 4, rows: 5, spacing: 10 });
  for (let f = 0; f < 120; f++) {
    G.stepCloth(calm, { pins: pinTop(calm, 0, 0) });
    G.stepCloth(windy, { pins: pinTop(windy, 0, 0), wind: { x: 0.2, y: 0 } });
  }
  assert.ok(Math.abs(bottomAvgX(calm) - 15) < 1, `calm ${bottomAvgX(calm)}`);
  assert.ok(bottomAvgX(windy) > 15 + 15, `windy ${bottomAvgX(windy)}`);
});

test('shouldTrailClothBehindWhenAnchorMovesForward', () => {
  // 바람 0, 앵커만 오른쪽으로 2px/프레임 출발: 출발 직후 30프레임 동안 아래 끝이 앵커보다 뒤(왼쪽)에 처진다.
  const cl = G.createCloth({ cols: 4, rows: 5, spacing: 10 });
  let lag = 0;
  for (let f = 0; f < 30; f++) { G.stepCloth(cl, { pins: pinTop(cl, f * 2, 0) }); lag += bottomAvgX(cl) - (f * 2 + 15); }
  assert.ok(lag / 30 < -10, `avg lag ${lag / 30}`);
});

test('shouldKeepSpringLengthNearRestWhileMoving', () => {
  const cl = G.createCloth({ cols: 4, rows: 5, spacing: 10 });
  for (let f = 0; f < 90; f++) G.stepCloth(cl, { pins: pinTop(cl, f * 2, 0), wind: { x: -0.1, y: 0 } });
  const worst = Math.max(...cl.cons.map(({ a, b, len }) => Math.abs(Math.hypot(cl.pts[a].x - cl.pts[b].x, cl.pts[a].y - cl.pts[b].y) - len) / len));
  assert.ok(worst < 0.1, `stretch ${worst}`);
});

// 머리카락 가닥: 뿌리 두 점을 머리에 고정, 나머지는 사슬
test('shouldDroopLessWhenStrandHasBendStiffness', () => {
  const make = (bend) => G.createStrand({ x: 0, y: 0, dx: 1, dy: 0, segments: 8, len: 5, bend });
  const limp = make(0), stiff = make(0.5);
  const pins = [{ i: 0, x: 0, y: 0 }, { i: 1, x: 5, y: 0 }];
  for (let f = 0; f < 90; f++) { G.stepCloth(limp, { pins }); G.stepCloth(stiff, { pins }); }
  const tipY = (s) => s.pts.at(-1).y;
  assert.ok(tipY(limp) > 30, `limp ${tipY(limp)}`);
  assert.ok(tipY(stiff) < tipY(limp) - 10, `stiff ${tipY(stiff)} limp ${tipY(limp)}`);
});

// 스키닝: 어깨 (0,0)에서 오른쪽으로 뼈1(길이 50) → 팔꿈치 (50,0) → 뼈2(길이 50). 팔 두께 반지름 10.
const ARM = { L1: 50, L2: 50, T: 10, n: 11 };
const rad = (d) => (d * Math.PI) / 180;

test('shouldMoveVertexWithElbowBoneByItsWeight', () => {
  // 팔꿈치 기준 90° 회전. 끝점 (100, 0)은 무게 1이면 (50, -50), 0이면 그대로, 0.5면 둘의 가운데.
  const p = { x: 100, y: 0 };
  const at = (w) => G.skinVertex(p, w, { elbow: { x: 50, y: 0 }, angle: rad(-90) });
  const near = (a, b) => Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9;
  assert.ok(near(at(0), { x: 100, y: 0 }));
  assert.ok(near(at(1), { x: 50, y: -50 }));
  assert.ok(near(at(0.5), { x: 75, y: -25 }));
});

test('shouldStretchElbowEdgeWhenRigidWeightsBend', () => {
  const rigid = G.armMetrics(G.skinArm({ ...ARM, angle: rad(-90), mode: 'rigid' }), ARM);
  const smooth = G.armMetrics(G.skinArm({ ...ARM, angle: rad(-90), mode: 'smooth', blend: 20 }), ARM);
  assert.ok(rigid.stretch > 2, `rigid ${rigid.stretch}`);
  assert.ok(smooth.stretch < 1.6, `smooth ${smooth.stretch}`);
});

test('shouldThinElbowWhenSmoothWeightsBendFar', () => {
  const rigid = G.armMetrics(G.skinArm({ ...ARM, angle: rad(-120), mode: 'rigid' }), ARM);
  const smooth = G.armMetrics(G.skinArm({ ...ARM, angle: rad(-120), mode: 'smooth', blend: 20 }), ARM);
  assert.ok(rigid.thickness > 0.99, `rigid ${rigid.thickness}`);
  assert.ok(Math.abs(smooth.thickness - 0.5) < 0.02, `smooth ${smooth.thickness}`);
});

test('shouldMixBlendShapePointsByWeight', () => {
  const neutral = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }];
  const smile = [{ x: 0, y: -4 }, { x: 10, y: 4 }, { x: 20, y: -4 }];
  assert.deepEqual(G.blendShape(neutral, smile, 0), neutral);
  assert.deepEqual(G.blendShape(neutral, smile, 1), smile);
  assert.deepEqual(G.blendShape(neutral, smile, 0.25), [{ x: 0, y: -1 }, { x: 10, y: 1 }, { x: 20, y: -1 }]);
});

// 순서 독립 투명도: 유리 3장(빨강 먼 z=3, 초록 z=2, 파랑 가까운 z=1, 불투명도 0.55)이 한 픽셀에 겹친다.
const GLASS = [
  { color: [0.95, 0.25, 0.25], a: 0.55, z: 3 },
  { color: [0.2, 0.85, 0.3], a: 0.55, z: 2 },
  { color: [0.25, 0.4, 0.95], a: 0.55, z: 1 },
];
const BG = [0.9, 0.9, 0.9];
const PERMS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
const key8 = (c) => G.to8bit(c).join(',');

test('shouldChangePixelWithDrawOrderWhenBlendingUnsorted', () => {
  const seen = new Set(PERMS.map((o) => key8(G.compositePixel(BG, o.map((i) => GLASS[i]), 'over'))));
  assert.equal(seen.size, 6);
});

test('shouldGiveSamePixelForEveryOrderWithWeightedBlendedOit', () => {
  const seen = new Set(PERMS.map((o) => key8(G.compositePixel(BG, o.map((i) => GLASS[i]), 'wboit'))));
  assert.equal(seen.size, 1);
});

test('shouldApproximateSortedPixelWithWeightedOitButNotEqualIt', () => {
  const sorted = G.compositePixel(BG, [GLASS[1], GLASS[2], GLASS[0]], 'sorted');
  assert.deepEqual(G.to8bit(sorted), G.to8bit(G.compositePixel(BG, GLASS, 'over'))); // 먼 것부터 = 정답
  const oit = G.compositePixel(BG, GLASS, 'wboit');
  const err = Math.max(...oit.map((v, k) => Math.abs(v - sorted[k])));
  assert.ok(err > 0.01 && err < 0.2, `err ${err}`);
});

// 알파 테스트 vs 알파 블렌딩: 1픽셀 잎(알파를 직접 지정)과 깊이 버퍼가 있는 작은 래스터라이저
const flat = (a, color, z) => ({ color, z, alphaAt: () => a });
const px = (img, x = 0, y = 0) => Array.from(img.color.slice((y * img.w + x) * 3, (y * img.w + x) * 3 + 3));

test('shouldDiscardBelowCutoffAndDrawOpaqueAboveWhenAlphaTested', () => {
  const opts = { w: 1, h: 1, bg: [0, 0, 1], mode: 'test', cutoff: 0.5 };
  assert.deepEqual(px(G.rasterLeaves([flat(0.3, [1, 0, 0], 1)], opts)), [0, 0, 1]);
  assert.deepEqual(px(G.rasterLeaves([flat(0.7, [1, 0, 0], 1)], opts)), [1, 0, 0]);
});

test('shouldMixWithBackgroundByAlphaWhenBlended', () => {
  const img = G.rasterLeaves([flat(0.25, [1, 0, 0], 1)], { w: 1, h: 1, bg: [0, 0, 1], mode: 'blend' });
  assert.deepEqual(px(img), [0.25, 0, 0.75]);
});

test('shouldShowBackgroundThroughNearFringeWhenBlendedFrontToBack', () => {
  // 가까운 잎의 투명한 테두리(알파 0.2) 뒤에 먼 잎(불투명)이 있다.
  const near = flat(0.2, [0, 1, 0], 1), far = flat(1, [1, 0, 0], 2);
  const opts = { w: 1, h: 1, bg: [0, 0, 1], mode: 'blend' };
  const backToFront = G.rasterLeaves([far, near], opts), frontToBack = G.rasterLeaves([near, far], opts);
  assert.equal(G.diffPixels(backToFront, frontToBack), 1);
  assert.ok(px(frontToBack)[2] > 0.7, '먼 잎 대신 배경(파랑)이 비친다');
});

test('shouldGiveSameImageInEitherOrderWhenAlphaTested', () => {
  const near = flat(0.2, [0, 1, 0], 1), far = flat(1, [1, 0, 0], 2);
  const opts = { w: 1, h: 1, bg: [0, 0, 1], mode: 'test', cutoff: 0.5 };
  assert.equal(G.diffPixels(G.rasterLeaves([far, near], opts), G.rasterLeaves([near, far], opts)), 0);
});

// 알파 투 커버리지: 픽셀마다 표본 4개(4x MSAA). 알파만큼 표본을 덮고, 표본마다 깊이를 따로 검사한다.
test('shouldCoverSamplesInProportionToAlpha', () => {
  const n = (a) => G.coverageMask(a, 0, 0).filter(Boolean).length;
  assert.equal(n(0.1), 0);
  assert.equal(n(0.3), 1);
  assert.equal(n(0.5), 2);
  assert.equal(n(0.9), 4);
});

test('shouldResolveHalfCoveredPixelToHalfLeafColorWithAlphaToCoverage', () => {
  const img = G.rasterLeaves([flat(0.5, [1, 0, 0], 1)], { w: 1, h: 1, bg: [0, 0, 1], mode: 'a2c' });
  assert.deepEqual(px(img), [0.5, 0, 0.5]);
});

test('shouldGiveSameImageInEitherOrderWithAlphaToCoverage', () => {
  const near = flat(0.25, [0, 1, 0], 1), far = flat(1, [1, 0, 0], 2);
  const opts = { w: 1, h: 1, bg: [0, 0, 1], mode: 'a2c' };
  const a = G.rasterLeaves([far, near], opts), b = G.rasterLeaves([near, far], opts);
  assert.equal(G.diffPixels(a, b), 0);
  assert.deepEqual(px(a), [0.75, 0.25, 0]); // 표본 1개는 가까운 잎, 3개는 먼 잎. 배경은 안 비친다.
});

// 실루엣 디테일: 반지름 r 원을 n각형으로 그릴 때 실루엣이 원에서 가장 많이 들어간 거리(px)
test('shouldShrinkSilhouetteErrorWhenPolygonHasMoreSides', () => {
  assert.ok(Math.abs(G.silhouetteError(50, 8) - 50 * (1 - Math.cos(Math.PI / 8))) < 1e-9);
  assert.ok(G.silhouetteError(50, 8) > 3.5);
  assert.ok(G.silhouetteError(50, 32) < 0.25);
});

test('shouldAddSidesAsObjectGrowsOnScreenToKeepErrorWithinBudget', () => {
  const small = G.sidesForError(12, 0.5), big = G.sidesForError(80, 0.5);
  assert.ok(big > small * 2, `small ${small} big ${big}`);
  for (const r of [12, 30, 80]) assert.ok(G.silhouetteError(r, G.sidesForError(r, 0.5)) <= 0.5);
  assert.ok(G.silhouetteError(80, G.sidesForError(80, 0.5) - 1) > 0.5, '필요한 만큼만 늘린다');
});

// 모따기 엣지: 정면에서 본 상자. 빛은 오른쪽 위 앞에서 온다.
test('shouldLightBevelTurnedToLightBrighterThanFrontFace', () => {
  const l = [1, -1, 1];
  const front = G.bevelShade([0, 0, 1], l);
  const topBevel = G.bevelShade([0, -Math.SQRT1_2, Math.SQRT1_2], l);
  const bottomBevel = G.bevelShade([0, Math.SQRT1_2, Math.SQRT1_2], l);
  assert.ok(Math.abs(front - 1 / Math.sqrt(3)) < 1e-9);
  assert.ok(topBevel > front + 0.2, `top ${topBevel} front ${front}`);
  assert.ok(bottomBevel < 0.01, `bottom ${bottomBevel}`);
});

test('shouldWearPaintOnlyNearEdges', () => {
  const w = 40, h = 30, width = 5;
  const m = G.edgeWearMask(w, h, { width, seed: 3 });
  let far = 0, rim = 0, rimTotal = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = Math.min(x, y, w - 1 - x, h - 1 - y);
    if (d >= width && m[y * w + x]) far++;
    if (d === 0) { rimTotal++; if (m[y * w + x]) rim++; }
  }
  assert.equal(far, 0);
  assert.ok(rim > rimTotal * 0.3 && rim < rimTotal, `rim ${rim}/${rimTotal}`); // 가장자리도 군데군데만 벗겨짐
});

// 가상화된 지오메트리: 위에서 본 2D 장면. 카메라 (0,0)이 +y 방향을 본다(시야 90°).
const CAM = { x: 0, y: 0, dir: Math.PI / 2, fov: Math.PI / 2, focal: 160 };
const ROCK = { tris0: 1024, clusters0: 64, e0: 0.02, maxLevel: 5 };

test('shouldPickCoarserClusterLevelWhenObjectIsFartherAway', () => {
  const near = G.pickLevel(ROCK.e0, CAM.focal / 20, ROCK.maxLevel);
  const far = G.pickLevel(ROCK.e0, CAM.focal / 160, ROCK.maxLevel);
  assert.ok(far > near, `near ${near} far ${far}`);
  // 고른 단계의 화면 오차는 1px 이하, 한 단계 더 거칠면 1px 초과
  const err = (L, d) => ROCK.e0 * 2 ** L * (CAM.focal / d);
  assert.ok(err(far, 160) <= 1 && err(far + 1, 160) > 1);
});

test('shouldSkipOutOfViewRocksAndDrawFewerTrianglesWhenVirtualized', () => {
  const rocks = [{ x: 0, y: 20, r: 3 }, { x: 0, y: 160, r: 3 }, { x: -100, y: 20, r: 3 }]; // 가까움, 멂, 시야 밖
  const full = G.meshletPlan(rocks, CAM, { ...ROCK, virtualized: false });
  const virt = G.meshletPlan(rocks, CAM, { ...ROCK, virtualized: true });
  assert.equal(full.tris, 3 * 1024);
  assert.equal(virt.items[2].tris, 0);
  assert.equal(virt.items[0].tris, 1024 / 4); // 단계 2
  assert.equal(virt.items[1].tris, 1024 / 32); // 단계 5
  assert.equal(virt.items[1].clusters, 2);
  assert.equal(virt.tris, 256 + 32);
});

// 메시 셰이더: 메시릿마다 바깥 법선(nx, ny)과 법선이 퍼진 반각 spread. 카메라 쪽을 전혀 안 보면 정점 처리 전에 버린다.
test('shouldCullMeshletFacingAwayFromCameraBeforeVertexWork', () => {
  const m = { x: 10, y: 0, r: 2, nx: 1, ny: 0, spread: 0.2 }; // 물체 (0,0)의 오른쪽 면
  const camLeft = { x: -60, y: 0, dir: 0, fov: Math.PI / 2 }, camRight = { x: 60, y: 0, dir: Math.PI, fov: Math.PI / 2 };
  assert.equal(G.meshletSurvives(m, camLeft), false); // 뒷면
  assert.equal(G.meshletSurvives(m, camRight), true);
  const offscreen = { ...m, x: 10, y: 200 };
  assert.equal(G.meshletSurvives(offscreen, camRight), false); // 시야 밖
});

test('shouldProcessVerticesOnlyForSurvivingMeshletsWithMeshShader', () => {
  const cam = { x: 60, y: 0, dir: Math.PI, fov: Math.PI / 2 };
  const ring = G.ringMeshlets({ x: 0, y: 0, r: 10, count: 8, verts: 64 });
  const classic = G.pipelineCounts(ring, cam, { meshShader: false });
  const mesh = G.pipelineCounts(ring, cam, { meshShader: true });
  assert.equal(classic.verts, 8 * 64);
  assert.equal(mesh.kept, ring.filter((m) => G.meshletSurvives(m, cam)).length);
  assert.ok(mesh.kept < 8 && mesh.kept >= 3, `kept ${mesh.kept}`);
  assert.equal(mesh.verts, mesh.kept * 64);
});
