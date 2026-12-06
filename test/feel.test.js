import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHitstop, createTrauma } from '../src/core/feel.js';

test('shouldPauseSimulationDuringHitstopFrames', () => {
  const hs = createHitstop();
  hs.trigger(3);
  const ticks = [hs.tick(), hs.tick(), hs.tick(), hs.tick()];
  assert.deepEqual(ticks, [false, false, false, true]);
});

test('shouldClampTraumaToOneAndDecayOverTime', () => {
  const t = createTrauma({ decayPerFrame: 0.1 });
  t.add(0.7); t.add(0.7);
  assert.equal(t.value, 1);
  t.tick();
  assert.ok(Math.abs(t.value - 0.9) < 1e-9);
});

test('shouldScaleShakeWithSquareOfTrauma', () => {
  const t = createTrauma({ decayPerFrame: 0, maxOffset: 10 });
  t.add(0.5);
  assert.equal(t.shakeAmount(), 2.5);
});

import { createInputBuffer, follow, lookahead, ease, deadzone, responseCurve, solveIK2, aimAssist, createRagdoll, stepRagdoll } from '../src/core/feel.js';

test('shouldReturnBufferedInputWithinWindow', () => {
  const buf = createInputBuffer({ window: 10 });
  buf.press(5);
  assert.equal(buf.take(12), true);
  assert.equal(buf.take(13), false); // 한 번 쓰면 사라진다
});

test('shouldDropBufferedInputAfterWindow', () => {
  const buf = createInputBuffer({ window: 10 });
  buf.press(5);
  assert.equal(buf.take(20), false);
});

test('shouldNeverRememberInputWhenWindowZero', () => {
  const buf = createInputBuffer({ window: 0 });
  buf.press(5);
  assert.equal(buf.take(6), false);
});

test('shouldApproachTargetExponentiallyWhenFollowing', () => {
  assert.equal(follow(0, 100, 0.25), 25);
  assert.equal(follow(0, 100, 1), 100);
});

test('shouldOffsetCameraTowardVelocityWithLookahead', () => {
  assert.equal(lookahead(2, { maxSpeed: 2, distance: 40 }), 40);
  assert.equal(lookahead(-1, { maxSpeed: 2, distance: 40 }), -20);
});

test('shouldStartAndEndEasingAtZeroAndOne', () => {
  for (const name of ['linear', 'outCubic', 'inCubic', 'inOutCubic', 'outBack']) {
    assert.ok(Math.abs(ease[name](0)) < 1e-9, name);
    assert.ok(Math.abs(ease[name](1) - 1) < 1e-9, name);
  }
  assert.ok(ease.outCubic(0.3) > 0.3);
  assert.ok(Math.max(...[0.6, 0.7, 0.8, 0.9].map(ease.outBack)) > 1);
});

test('shouldZeroInputInsideDeadzoneAndRescaleOutside', () => {
  assert.deepEqual(deadzone(0.1, 0, 0.2), { x: 0, y: 0 });
  const o = deadzone(1, 0, 0.2);
  assert.ok(Math.abs(o.x - 1) < 1e-9);
  assert.ok(Math.abs(deadzone(0.6, 0, 0.2).x - 0.5) < 1e-9);
});

test('shouldCurveResponseWithExponent', () => {
  assert.equal(responseCurve(0.5, 1), 0.5);
  assert.equal(responseCurve(0.5, 2), 0.25);
  assert.equal(responseCurve(-0.5, 2), -0.25);
});

test('shouldReachTargetWithTwoBoneIK', () => {
  const r = solveIK2(0, 0, 10, 10, 12, 8, 1);
  assert.ok(Math.hypot(r.ex - 12, r.ey - 8) < 1e-6);
  assert.ok(Math.abs(Math.hypot(r.kx, r.ky) - 10) < 1e-6);
});

test('shouldPullAimTowardTargetInsideCone', () => {
  const targets = [{ x: 100, y: 10 }];
  const a = aimAssist(0, { x: 0, y: 0 }, targets, { cone: 0.3, strength: 0.5 });
  assert.ok(a > 0 && a < Math.atan2(10, 100));
  assert.equal(aimAssist(1.5, { x: 0, y: 0 }, targets, { cone: 0.3, strength: 0.5 }), 1.5);
});

test('shouldKeepRagdollBoneLengthsWhileFalling', () => {
  const rd = createRagdoll(100, 50);
  for (let i = 0; i < 60; i++) stepRagdoll(rd, { floorY: 140 });
  for (const [i, [a, b, len]] of rd.links.entries()) {
    if (rd.loose.has(i)) continue;
    const d = Math.hypot(rd.pts[a].x - rd.pts[b].x, rd.pts[a].y - rd.pts[b].y);
    assert.ok(Math.abs(d - len) < 1.5);
  }
  assert.ok(rd.pts.every((p) => p.y <= 140.01));
});
