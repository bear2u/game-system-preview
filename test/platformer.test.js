import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBody, step } from '../src/core/platformer.js';

const floor = { solids: [{ x: 0, y: 100, w: 200, h: 20 }] };
const idle = { left: false, right: false, jump: false, jumpPressed: false, down: false };

test('shouldBeGroundedWhenStandingOnFloor', () => {
  const b = createBody({ x: 50, y: 84, w: 10, h: 16 });
  step(b, idle, floor, {});
  assert.equal(b.grounded, true);
  assert.equal(b.y, 84);
});

const ledge = { solids: [{ x: 0, y: 100, w: 60, h: 20 }] };
const run = (b, world, params, inputs) => { for (const i of inputs) step(b, { ...idle, ...i }, world, params); return b; };
const walkOff = (params) => {
  const b = createBody({ x: 48, y: 84, w: 10, h: 16 });
  run(b, ledge, params, [{}]);
  // 오른쪽으로 걸어 발판 끝을 벗어날 때까지
  let n = 0;
  while (b.grounded && n++ < 100) step(b, { ...idle, right: true }, ledge, params);
  return b;
};

test('shouldFallWhenWalkingOffLedge', () => {
  const b = walkOff({});
  run(b, ledge, {}, Array(10).fill({}));
  assert.ok(b.y > 84);
  assert.equal(b.grounded, false);
});

test('shouldJumpWhenJumpPressedOnGround', () => {
  const b = createBody({ x: 20, y: 84, w: 10, h: 16 });
  run(b, ledge, {}, [{}, { jump: true, jumpPressed: true }]);
  assert.ok(b.vy < 0);
});

test('shouldIgnoreLateJumpWhenCoyoteTimeOff', () => {
  const b = walkOff({ coyoteFrames: 0 });
  run(b, ledge, {}, [{}, {}, { jump: true, jumpPressed: true }]);
  assert.ok(b.vy >= 0);
});

test('shouldJumpWithinCoyoteWindowWhenCoyoteTimeOn', () => {
  const params = { coyoteFrames: 6 };
  const b = walkOff(params);
  run(b, ledge, params, [{}, {}, { jump: true, jumpPressed: true }]);
  assert.ok(b.vy < 0);
});

test('shouldIgnoreJumpAfterCoyoteWindowExpires', () => {
  const params = { coyoteFrames: 6 };
  const b = walkOff(params);
  run(b, ledge, params, [...Array(8).fill({}), { jump: true, jumpPressed: true }]);
  assert.ok(b.vy >= 0);
});

const fallOnto = (params, inputsBeforeLanding) => {
  const b = createBody({ x: 20, y: 40, w: 10, h: 16 });
  const seq = [];
  // 바닥(84)까지 떨어지는 동안의 입력
  let n = 0;
  while (!b.grounded && n++ < 200) {
    const framesLeft = Math.ceil((84 - b.y) / Math.max(b.vy + 0.45, 0.45));
    const i = framesLeft <= inputsBeforeLanding ? { jump: true, jumpPressed: seq.length === 0 } : {};
    if (i.jump) seq.push(n);
    step(b, { ...idle, ...i }, floor, params);
  }
  step(b, { ...idle, jump: true }, floor, params);
  return b;
};

test('shouldDropJumpPressedBeforeLandingWhenBufferOff', () => {
  const b = fallOnto({ jumpBufferFrames: 0 }, 3);
  assert.equal(b.grounded, true);
});

test('shouldJumpOnLandingWhenPressedWithinBuffer', () => {
  const b = fallOnto({ jumpBufferFrames: 6 }, 3);
  assert.ok(b.vy < 0);
});

const peak = (params, holdFrames) => {
  const b = createBody({ x: 20, y: 84, w: 10, h: 16 });
  step(b, idle, floor, params);
  let minY = b.y;
  for (let f = 0; f < 80; f++) {
    const held = f < holdFrames;
    step(b, { ...idle, jump: held, jumpPressed: f === 0 }, floor, params);
    minY = Math.min(minY, b.y);
  }
  return 84 - minY;
};

test('shouldJumpLowerWhenReleasedEarlyWithVariableJump', () => {
  const params = { variableJump: true };
  assert.ok(peak(params, 3) < peak(params, 40) - 15);
});

test('shouldJumpSameHeightWhenVariableJumpOff', () => {
  assert.equal(peak({}, 3), peak({}, 40));
});

test('shouldHangLongerNearApexWithApexGravity', () => {
  const air = (params) => {
    const b = createBody({ x: 20, y: 84, w: 10, h: 16 });
    step(b, idle, floor, params);
    let n = 0;
    step(b, { ...idle, jump: true, jumpPressed: true }, floor, params);
    while (!b.grounded && n++ < 200) step(b, { ...idle, jump: true }, floor, params);
    return n;
  };
  assert.ok(air({ apexGravityMul: 0.4, apexThreshold: 1.5 }) > air({}) + 3);
});

test('shouldFallFasterWhenHoldingDownWithFastFall', () => {
  const vyAfter = (params) => {
    const b = createBody({ x: 20, y: 0, w: 10, h: 16 });
    for (let i = 0; i < 40; i++) step(b, { ...idle, down: true }, { solids: [] }, params);
    return b.vy;
  };
  assert.ok(vyAfter({ fastFallMul: 2 }) > vyAfter({}) + 3);
});

test('shouldAccelerateGraduallyWithAccelCurve', () => {
  const b = createBody({ x: 20, y: 84, w: 10, h: 16 });
  step(b, idle, floor, { accel: 0.2 });
  step(b, { ...idle, right: true }, floor, { accel: 0.2 });
  assert.ok(b.vx > 0 && b.vx < 1);
});

test('shouldSlideAfterReleaseWithFriction', () => {
  const params = { accel: 0.5, decel: 0.1 };
  const b = createBody({ x: 20, y: 84, w: 10, h: 16 });
  run(b, floor, params, [...Array(20).fill({ right: true }), {}]);
  assert.ok(b.vx > 1);
});

test('shouldKeepVelocityInAirWhenAirControlOff', () => {
  const params = { accel: 0.5, airControl: 0 };
  const b = createBody({ x: 20, y: 84, w: 10, h: 16 });
  run(b, floor, params, [...Array(20).fill({ right: true }), { right: true, jump: true, jumpPressed: true }]);
  const vx = b.vx;
  run(b, floor, params, Array(5).fill({ left: true, jump: true }));
  assert.equal(b.vx, vx);
});

test('shouldStopOnLandingWhenMomentumOff', () => {
  const params = { accel: 0.5, decel: 0.1, keepMomentum: false };
  const b = createBody({ x: 20, y: 70, w: 10, h: 16 });
  b.vx = 2;
  let n = 0;
  while (!b.grounded && n++ < 50) step(b, idle, floor, params);
  assert.equal(b.vx, 0);
});

const lip = { solids: [{ x: 0, y: 100, w: 200, h: 20 }, { x: 60, y: 94, w: 140, h: 6 }] };

test('shouldBeBlockedByLipWhenStepHeightZero', () => {
  const b = createBody({ x: 30, y: 84, w: 10, h: 16 });
  run(b, lip, {}, Array(40).fill({ right: true }));
  assert.ok(b.x <= 50);
});

test('shouldStepOverLipWithinStepHeight', () => {
  const b = createBody({ x: 30, y: 84, w: 10, h: 16 });
  run(b, lip, { stepHeight: 8 }, Array(40).fill({ right: true }));
  assert.ok(b.x > 60);
  assert.equal(b.y, 78);
});

test('shouldPopUpOntoLedgeWhenSlightlyShortWithLedgeAssist', () => {
  const wall = { solids: [{ x: 60, y: 60, w: 40, h: 60 }] };
  const make = () => { const b = createBody({ x: 48, y: 46, w: 10, h: 16 }); b.vy = 1; b.vx = 2; return b; };
  const off = run(make(), wall, {}, Array(8).fill({ right: true }));
  const on = run(make(), wall, { ledgeAssist: 6 }, Array(8).fill({ right: true }));
  assert.ok(off.x < 60);
  assert.ok(on.x >= 60 && on.grounded);
});

const hill = { solids: [], heightAt: (x) => 100 + x * 0.5 };

test('shouldLeaveGroundWalkingDownSlopeWithoutSnap', () => {
  const b = createBody({ x: 20, y: 96.5, w: 10, h: 16 });
  step(b, idle, hill, {});
  let airborne = 0;
  for (let i = 0; i < 30; i++) { step(b, { ...idle, right: true }, hill, { runSpeed: 3 }); if (!b.grounded) airborne++; }
  assert.ok(airborne > 5);
});

test('shouldStickToSlopeWithSlopeSnap', () => {
  const b = createBody({ x: 20, y: 96.5, w: 10, h: 16 });
  step(b, idle, hill, { slopeSnap: 6 });
  let airborne = 0;
  for (let i = 0; i < 30; i++) { step(b, { ...idle, right: true }, hill, { runSpeed: 3, slopeSnap: 6 }); if (!b.grounded) airborne++; }
  assert.equal(airborne, 0);
});
