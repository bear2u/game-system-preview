import { test } from 'node:test';
import assert from 'node:assert/strict';
import { raySegment, castRay, rectSegs, createShadowMap, shadowLit, pcfLit, pcssLit, rayLit, occlusion, bentNormal, specularVisibility, contactShadow, capsuleShadow } from '../src/core/shadow.js';

const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

test('shouldReturnDistanceWhenRayCrossesSegment', () => {
  const t = raySegment({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 5, y: -1 }, { x: 5, y: 1 });
  assert.ok(near(t, 5));
});

test('shouldMissWhenSegmentIsBehindOrBesideRay', () => {
  assert.equal(raySegment({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: -5, y: -1 }, { x: -5, y: 1 }), Infinity);
  assert.equal(raySegment({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 5, y: 1 }, { x: 5, y: 3 }), Infinity);
});

test('shouldReturnNearestHitAmongRectEdges', () => {
  const segs = [...rectSegs({ x: 10, y: -5, w: 10, h: 10 }), ...rectSegs({ x: 40, y: -5, w: 10, h: 10 })];
  assert.ok(near(castRay({ x: 0, y: 0 }, { x: 1, y: 0 }, segs), 10));
  assert.equal(castRay({ x: 0, y: 0 }, { x: 1, y: 0 }, segs, 8), Infinity);
});

// 위에서 곧게 내리쬐는 빛(angle 0): u = x, 깊이 = y
const boxOnGround = () => [...rectSegs({ x: 40, y: 50, w: 20, h: 10 }), [{ x: 0, y: 100 }, { x: 200, y: 100 }]];

test('shouldStoreNearestDepthPerTexelInShadowMap', () => {
  const map = createShadowMap({ angle: 0, u0: 0, u1: 100, res: 10, segs: boxOnGround() });
  assert.equal(map.depth.length, 10);
  assert.ok(near(map.depth[4], 50));
  assert.ok(near(map.depth[0], 100));
});

test('shouldShadowPointWhenItIsDeeperThanStoredDepth', () => {
  const map = createShadowMap({ angle: 0, u0: 0, u1: 100, res: 10, segs: boxOnGround() });
  assert.equal(shadowLit(map, 45, 99, 1), false);
  assert.equal(shadowLit(map, 5, 99, 1), true);
  assert.equal(shadowLit(map, 45, 40, 1), true);
});

test('shouldAverageNeighbourComparisonsWhenUsingPcf', () => {
  const map = createShadowMap({ angle: 0, u0: 0, u1: 100, res: 10, segs: boxOnGround() });
  // 그림자 경계 칸(x=62, 칸 6)은 이웃 칸 중 칸 4·5가 상자를 담고 있다
  assert.ok(near(pcfLit(map, 62, 99, 1, 2), 3 / 5));
  assert.equal(pcfLit(map, 50, 99, 1, 0), 0);
  assert.equal(pcfLit(map, 10, 99, 1, 2), 1);
});

test('shouldWidenSoftEdgeWhenReceiverIsFartherFromBlockerWithPcss', () => {
  const ground = [{ x: 0, y: 100 }, { x: 200, y: 100 }];
  const far = createShadowMap({ angle: 0, u0: 0, u1: 100, res: 10, segs: [...rectSegs({ x: 40, y: 40, w: 20, h: 10 }), ground] });
  const close = createShadowMap({ angle: 0, u0: 0, u1: 100, res: 10, segs: [...rectSegs({ x: 40, y: 88, w: 20, h: 10 }), ground] });
  const opts = { bias: 1, lightSize: 0.2, search: 3 };
  assert.equal(pcssLit(close, 65, 99, opts), 1);
  assert.ok(near(pcssLit(far, 65, 99, opts), 2 / 3));
});

// 비스듬한 빛 아래의 기둥과 바닥 (바닥도 섀도 맵에 들어간다)
const slantMap = () => createShadowMap({ angle: 0.6, u0: -120, u1: 300, res: 105, segs: [...rectSegs({ x: 40, y: 60, w: 8, h: 80 }), [{ x: -200, y: 140 }, { x: 400, y: 140 }]] });
const groundLitCount = (map, bias) => {
  let n = 0;
  for (let x = 120; x < 220; x++) n += shadowLit(map, x, 140, bias) ? 1 : 0;
  return n;
};

test('shouldStripeOpenGroundWithAcneWhenBiasIsZero', () => {
  const map = slantMap();
  const lit = groundLitCount(map, 0);
  assert.ok(lit > 20 && lit < 80, `빛 받은 점 ${lit}/100`);
  assert.equal(groundLitCount(map, 3), 100);
});

test('shouldDetachShadowFromOccluderBaseWhenBiasIsTooLarge', () => {
  const map = slantMap();
  // 기둥 밑동 바로 옆 바닥 (x=50): 적당한 바이어스면 그림자, 너무 크면 빛 (피터패닝)
  assert.equal(shadowLit(map, 50, 140, 3), false);
  assert.equal(shadowLit(map, 50, 140, 25), true);
  // 기둥에서 먼 그림자 쪽은 여전히 그림자
  assert.equal(shadowLit(map, 80, 140, 25), false);
});

test('shouldCatchThinRailingShadowThatCoarseShadowMapMisses', () => {
  // 두께 2px 난간 기둥, 빛은 위에서 곧게
  const segs = [...rectSegs({ x: 47, y: 60, w: 2, h: 30 }), [{ x: 0, y: 100 }, { x: 200, y: 100 }]];
  const coarse = createShadowMap({ angle: 0, u0: 0, u1: 100, res: 5, segs });
  assert.equal(shadowLit(coarse, 48, 99, 1), true);
  assert.equal(rayLit(48, 99, 0, segs), false);
  assert.equal(rayLit(60, 99, 0, segs), true);
});

// 바닥(y=100)과 왼쪽 벽(x=0)이 만나는 구석
const room = [[{ x: -50, y: 100 }, { x: 300, y: 100 }], [{ x: 0, y: -50 }, { x: 0, y: 100 }]];
const UP = { x: 0, y: -1 };

test('shouldDarkenCornerMoreThanOpenFloorWithAmbientOcclusion', () => {
  const opts = { samples: 8, radius: 30 };
  assert.ok(occlusion(4, 99, UP, room, opts) >= 0.375);
  assert.equal(occlusion(150, 99, UP, room, opts), 0);
});

test('shouldBendNormalAwayFromNearbyWall', () => {
  const opts = { samples: 8, radius: 30 };
  const b = bentNormal(4, 99, UP, room, opts);
  assert.ok(b.x > 0.3, `벽(왼쪽) 반대쪽으로 기울어야 함: ${b.x}`);
  assert.ok(near(Math.hypot(b.x, b.y), 1));
  const open = bentNormal(150, 99, UP, room, opts);
  assert.ok(near(open.x, 0) && near(open.y, -1));
});

test('shouldDimHighlightWhenReflectionDirectionIsBlocked', () => {
  const opts = { radius: 40, spread: 0.3, samples: 5 };
  // 구석 바닥에서 왼쪽 위(벽 쪽)로 반사되는 빛은 벽에 막힌다
  const intoWall = { x: -Math.SQRT1_2, y: -Math.SQRT1_2 };
  assert.ok(specularVisibility(6, 99, intoWall, room, opts) < 0.5);
  assert.equal(specularVisibility(150, 99, intoWall, room, opts), 1);
});

test('shouldDarkenContactShadowMostWhenTouchingAndFadeWithGap', () => {
  assert.equal(contactShadow(0, 8), 1);
  assert.ok(near(contactShadow(4, 8), 0.5));
  assert.equal(contactShadow(12, 8), 0);
});

test('shouldPlaceCapsuleShadowAwayFromLampAndFadeWhenRising', () => {
  const lamp = { x: 160, y: 30 };
  const standing = capsuleShadow({ x: 220, bottom: 140, top: 100, radius: 8, groundY: 140, light: lamp });
  assert.ok(standing.x1 > standing.x0 && standing.x0 >= 220 - 8, '등 뒤(램프 반대쪽)로 늘어난다');
  const jumping = capsuleShadow({ x: 220, bottom: 110, top: 70, radius: 8, groundY: 140, light: lamp });
  assert.ok(jumping.alpha < standing.alpha);
});
