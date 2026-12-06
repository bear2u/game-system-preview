import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../src/core/net-c.js';

// 고정 시간 단계
const JUMP = { vx: 150, vy: 420, g: -1200 };
const runFrames = (frameDt, n, fixed) => {
  const b = N.createJumper(JUMP);
  const stepper = N.createFixedStepper(1 / 60);
  for (let i = 0; i < n; i++) {
    if (fixed) stepper.advance(frameDt, (dt) => N.stepJumper(b, dt, {}));
    else N.stepJumper(b, frameDt, {});
  }
  return b;
};

test('shouldLandAtSameSpotWhenFixedStepRegardlessOfFrameTime', () => {
  const fast = runFrames(1 / 60, 120, true);
  const slow = runFrames(1 / 12, 24, true);
  assert.equal(fast.landedX, slow.landedX);
  assert.ok(fast.landedX > 0);
});

test('shouldReachLowerApexWhenVariableStepUsesLongFrames', () => {
  const fast = runFrames(1 / 60, 120, false);
  const slow = runFrames(1 / 12, 24, false);
  assert.ok(fast.apex - slow.apex > 10, `${fast.apex} vs ${slow.apex}`);
  assert.notEqual(fast.landedX, slow.landedX);
});

test('shouldStopAtWallWhenFeetAreBelowWallTop', () => {
  const b = N.createJumper({ vx: 150, vy: 0, g: 0 });
  for (let i = 0; i < 30; i++) N.stepJumper(b, 1 / 60, { wall: { x0: 40, x1: 60, top: 62 } });
  assert.equal(b.blocked, true);
  assert.ok(b.x <= 40);
});

test('shouldBlockOnlySlowMachineAtWallWhenVariableStepInFixedStepDemo', async () => {
  const { FIX } = await import('../demos/net-fixed-step.js');
  const run = (fps, fixed) => {
    const b = N.createJumper(FIX.jump);
    const st = N.createFixedStepper(1 / 60);
    for (let i = 0; i < fps * 2; i++) {
      if (fixed) st.advance(1 / fps, (dt) => N.stepJumper(b, dt, { wall: FIX.wall }));
      else N.stepJumper(b, 1 / fps, { wall: FIX.wall });
    }
    return b;
  };
  assert.deepEqual(FIX.machines.map((m) => run(m.fps, false).blocked), [false, true]);
  assert.deepEqual(FIX.machines.map((m) => run(m.fps, true).landedX), [205, 205]);
});

// 결정론
import { rng } from '../src/engine/draw.js';
const playFight = (seed, n) => {
  const fight = N.createFight({ hp: 100, rand: rng(seed) });
  for (let i = 0; i < n; i++) N.attack(fight);
  return fight;
};

test('shouldEndWithSameHashWhenReplayedWithSameSeedAndInputs', () => {
  const a = playFight(42, 6), b = playFight(42, 6);
  assert.equal(N.fightHash(a), N.fightHash(b));
  assert.deepEqual(a.log, b.log);
});

test('shouldReportFirstAttackWhereReplayDivergesWhenSeedDiffers', () => {
  const a = playFight(1712, 6), b = playFight(1745, 6);
  const at = N.firstDesync(a.log, b.log);
  assert.ok(at !== null && at < 6);
  assert.equal(a.log.slice(0, at).every((e, i) => e.hash === b.log[i].hash), true);
  assert.equal(N.firstDesync(playFight(42, 6).log, playFight(42, 6).log), null);
});

test('shouldDesyncAtThirdAttackOnlyWhenSeedIsNotSavedInDeterminismDemo', async () => {
  const { DET } = await import('../demos/net-determinism.js');
  const n = DET.attacks.length;
  const original = playFight(DET.seeds.original, n);
  assert.equal(N.firstDesync(original.log, playFight(DET.seeds.rerunClock, n).log), 2);
  assert.equal(N.firstDesync(original.log, playFight(DET.seeds.original, n).log), null);
});

// 대형 월드 좌표/원점 재설정
test('shouldSnapSmallOffsetToFloat32GridFarFromOrigin', () => {
  assert.equal(N.f32Offset(3e6, 0.1), 0);
  assert.equal(N.f32Offset(3e6, 0.2), 0.25);
});

test('shouldKeepSmallOffsetPreciseAfterOriginMovesNearPlayer', () => {
  const origin = N.rebaseOrigin(0, 3e6 + 0.4, 1000);
  assert.equal(origin, 3e6 + 0.4);
  assert.ok(Math.abs(N.f32Offset(3e6 + 0.4, 0.1, origin) - 0.1) < 1e-6);
  assert.equal(N.rebaseOrigin(origin, origin + 999, 1000), origin);
});

test('shouldJitterOverTenCentimetersOnlyWithoutRebasingAtLastOriginDemoPhase', async () => {
  const { ORI } = await import('../demos/net-origin-shift.js');
  const km = ORI.phases.at(-1).km, px = km * 1000 + 0.37;
  const worst = (origin) => Math.max(...Array.from({ length: ORI.period }, (_, k) => {
    const off = ORI.radius * Math.cos((k / ORI.period) * Math.PI * 2);
    return Math.abs(N.f32Offset(px, off, origin) - off);
  }));
  assert.ok(worst(0) > 0.1, `${worst(0)}`);
  assert.ok(worst(N.rebaseOrigin(0, px, ORI.threshold)) < 1e-6);
});

// 부동소수점 결정론
test('shouldGiveDifferentLastBitsWhenFloatSumIsGroupedDifferently', () => {
  assert.notEqual(N.sum3(0.1, 0.2, 0.3, 'A'), N.sum3(0.1, 0.2, 0.3, 'B'));
  assert.equal(N.sum3(1, 2, 3, 'A'), N.sum3(1, 2, 3, 'B'));
});

const pegWorld = () => {
  const pegs = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) pegs.push({ x: 60 + c * 34 + (r % 2) * 17, y: 62 + r * 26, r: 7 });
  return { pegs, box: { x0: 30, x1: 290, y0: 30, y1: 166 }, g: 0.3 };
};
const ballGap = (world, steps) => {
  const a = N.createBall(world, 60.3, 50.1, 2.13, 0), b = N.createBall(world, 60.3, 50.1, 2.13, 0);
  for (let i = 0; i < steps; i++) { N.stepBall(a, world, 'A'); N.stepBall(b, world, 'B'); }
  return Math.hypot(a.x - b.x, a.y - b.y);
};

test('shouldDriftApartWhenFloatBallSumsKinematicsInDifferentOrder', () => {
  const world = pegWorld();
  assert.ok(ballGap(world, 20) < 1e-9);
  assert.ok(ballGap(world, 300) > 10);
});

test('shouldStayBitIdenticalWhenFixedPointBallSumsInEitherOrder', () => {
  const world = N.toFixedWorld(pegWorld(), 1024);
  assert.equal(ballGap(world, 600), 0);
  const b = N.createBall(world, 60.3, 50.1, 2.13, 0);
  for (let i = 0; i < 600; i++) N.stepBall(b, world, 'A');
  assert.ok([b.x, b.y, b.vx, b.vy].every(Number.isInteger));
});

test('shouldSplitFloatBallsByOverOnePixelButNotFixedPointBallsInFloatDemo', async () => {
  const { FLT } = await import('../demos/net-float-determinism.js');
  const gap = (world, k, steps) => {
    const a = N.createBall(world, ...FLT.start), b = N.createBall(world, ...FLT.start);
    for (let i = 0; i < steps; i++) { N.stepBall(a, world, 'A'); N.stepBall(b, world, 'B'); }
    return Math.hypot(a.x - b.x, a.y - b.y) / k;
  };
  assert.ok(gap(FLT.world, 1, 160) > 1);
  assert.equal(gap(N.toFixedWorld(FLT.world, FLT.one), FLT.one, 300), 0);
});

// 멱등성
test('shouldChargeOnceWhenSameRequestKeyIsRetried', () => {
  const shop = N.createShop({ gold: 500, price: 100, idempotent: true });
  const r = [1, 2, 3].map(() => N.handlePurchase(shop, { key: 'buy-7' }));
  assert.deepEqual([shop.gold, shop.items], [400, 1]);
  assert.deepEqual(r.map((x) => x.replayed), [false, true, true]);
});

test('shouldChargeEveryRetryWhenServerIgnoresRequestKey', () => {
  const shop = N.createShop({ gold: 500, price: 100, idempotent: false });
  [1, 2, 3].forEach(() => N.handlePurchase(shop, { key: 'buy-7' }));
  assert.deepEqual([shop.gold, shop.items, shop.charges], [200, 3, 3]);
});

// 원자성
const buySteps = (failSecond) => [
  { name: '금화 차감', apply: (st) => { st.gold -= 300; } },
  { name: '검 지급', apply: (st) => { if (failSecond) throw new Error('저장 실패'); st.items.push('검'); } },
];

test('shouldKeepEarlierStepWhenLaterStepFailsWithoutTransaction', () => {
  const st = { gold: 1000, items: [] };
  const r = N.runSteps(st, buySteps(true), { atomic: false });
  assert.deepEqual([r.ok, r.failedAt, st.gold, st.items.length], [false, 1, 700, 0]);
});

test('shouldRollBackEveryStepWhenAnyStepFailsInTransaction', () => {
  const st = { gold: 1000, items: [] };
  const r = N.runSteps(st, buySteps(true), { atomic: true });
  assert.deepEqual([r.ok, r.failedAt, st.gold, st.items.length], [false, 1, 1000, 0]);
  const ok = N.runSteps(st, buySteps(false), { atomic: true });
  assert.deepEqual([ok.ok, st.gold, st.items], [true, 700, ['검']]);
});

// 불변 조건
test('shouldReportViolationWhenHpLeavesZeroToMaxRange', () => {
  assert.deepEqual(N.checkHp(120, 100), { ok: false, msg: 'hp 120 > 최대 100' });
  assert.deepEqual(N.checkHp(-45, 100), { ok: false, msg: 'hp -45 < 0' });
  assert.deepEqual(N.checkHp(100, 100), { ok: true, msg: '0 ≤ hp ≤ 100' });
});

test('shouldKeepHpInsideRangeThroughEveryChangeWhenOnlyGuardedSetterIsUsed', () => {
  const deltas = [+30, -15, -150, +40];
  let raw = 90, guarded = 90;
  const rawChecks = [], guardedChecks = [];
  for (const d of deltas) {
    raw = N.changeHp(raw, d, { max: 100, guarded: false });
    guarded = N.changeHp(guarded, d, { max: 100, guarded: true });
    rawChecks.push(N.checkHp(raw, 100).ok);
    guardedChecks.push(N.checkHp(guarded, 100).ok);
  }
  assert.deepEqual([raw, guarded], [-5, 40]);
  assert.deepEqual(rawChecks, [false, false, false, false]);
  assert.ok(guardedChecks.every(Boolean));
});

// 공허하게 참
test('shouldBeVacuouslyTrueWhenThereIsNoEnemyToCheck', () => {
  assert.deepEqual(N.allDefeated([], { requireAny: false }), { value: true, checked: 0, vacuous: true });
  assert.deepEqual(N.allDefeated([{ dead: true }, { dead: false }], { requireAny: false }), { value: false, checked: 2, vacuous: false });
});

test('shouldWithholdTruthWhenNoEnemyWasCheckedAndAtLeastOneIsRequired', () => {
  assert.equal(N.allDefeated([], { requireAny: true }).value, false);
  assert.equal(N.allDefeated([{ dead: true }], { requireAny: true }).value, true);
});

// 퍼징
const VALID_SAVE = [1, 100, 2, 0, 3];
test('shouldPassHandWrittenExampleSavesEvenThoughLoaderHasBug', () => {
  assert.deepEqual(N.loadSave(VALID_SAVE), { ok: true, hp: 100, items: ['검', '열쇠'] });
  assert.deepEqual(N.loadSave([2, 100, 0]), { ok: false, error: '버전이 다름' });
  assert.deepEqual(N.loadSave([1, 50, 0]), { ok: true, hp: 50, items: [] });
});

test('shouldCatchCrashWithItsInputWhenFuzzingLoaderWithRandomMutations', () => {
  const rand = rng(5);
  const runs = Array.from({ length: 200 }, () => N.fuzzOnce(N.loadSave, VALID_SAVE, rand));
  const crash = runs.find((r) => r.outcome === 'crash');
  assert.ok(crash, 'no crash found');
  assert.throws(() => N.loadSave(crash.input));
  assert.ok(runs.some((r) => r.outcome !== 'crash'));
});

test('shouldFindBothOffByOneCrashesWithFuzzDemoSeedButNoneWithExamples', async () => {
  const { FUZZ, crashKind } = await import('../demos/net-fuzzing.js');
  const rand = rng(FUZZ.seed);
  const kinds = new Set();
  for (let i = 0; i < FUZZ.total; i++) {
    const r = N.fuzzOnce(N.loadSave, FUZZ.valid, rand);
    if (r.outcome === 'crash') kinds.add(crashKind(r.input));
  }
  assert.equal(kinds.size, 2);
  for (const ex of FUZZ.examples) assert.doesNotThrow(() => N.loadSave(ex));
});

// 속성 기반 테스트
test('shouldPassHandPickedRankExamplesDespiteDuplicateScoreBug', () => {
  assert.deepEqual(N.rankScores([30, 10, 20]), [30, 20, 10]);
  assert.deepEqual(N.rankScores([5]), [5]);
  assert.deepEqual(N.rankScores([]), []);
});

test('shouldReportBrokenPropertyWhenEqualScoresDisappear', () => {
  assert.deepEqual(N.checkRankProperty([7, 3, 7]), { ok: false, why: '개수 3 → 2' });
  assert.deepEqual(N.checkRankProperty([4, 9, 1]), { ok: true, why: '' });
});

test('shouldShrinkFailingRankInputToTwoEqualZeros', () => {
  const steps = N.shrink([57, 12, 57, 30], (xs) => !N.checkRankProperty(xs).ok);
  assert.deepEqual(steps.at(-1), [0, 0]);
  assert.ok(steps.every((xs) => !N.checkRankProperty(xs).ok));
});

test('shouldGenerateRandomScoreListsWithinLengthAndValueBounds', () => {
  const rand = rng(3);
  const lists = Array.from({ length: 50 }, () => N.genScores(rand, 6, 99));
  assert.ok(lists.every((xs) => xs.length <= 6 && xs.every((v) => Number.isInteger(v) && v >= 0 && v <= 99)));
  assert.ok(new Set(lists.map((xs) => xs.length)).size > 3);
});

test('shouldBreakRankPropertyAtNinthRandomInputWithPropertyDemoSeed', async () => {
  const { PROP } = await import('../demos/net-property-test.js');
  const rand = rng(PROP.seed);
  let n = 0, input;
  do { input = N.genScores(rand, PROP.maxLen, PROP.maxVal); n++; } while (N.checkRankProperty(input).ok);
  assert.equal(n, 9);
  assert.deepEqual(N.shrink(input, (xs) => !N.checkRankProperty(xs).ok).at(-1), [0, 0]);
  assert.ok(PROP.examples.every((xs) => N.checkRankProperty(xs).ok));
});

// 골든/스냅샷 테스트
test('shouldFindNoDifferenceWhenRenderMatchesGolden', () => {
  const golden = N.renderHud({ buttonY: 16 });
  assert.equal(N.diffGrid(golden, N.renderHud({ buttonY: 16 })).count, 0);
});

test('shouldPassPresenceChecksButShowChangedCellsWhenButtonCoversHealthBar', () => {
  const golden = N.renderHud({ buttonY: 16 }), broken = N.renderHud({ buttonY: 2 });
  assert.deepEqual(N.presenceChecks(broken).map((c) => c.ok), [true, true, true]);
  const d = N.diffGrid(golden, broken);
  assert.equal(d.count, 120);
  assert.ok(d.cells.some(([x, y]) => y === 3 && x === 25));
});

// 회귀 게이트
test('shouldBlockMergeWhenAnyTestFailsOrFrameTimeIsOverBudget', () => {
  const opt = { enabled: true, budgetMs: 16.7 };
  assert.deepEqual(N.regressionGate({ passed: 40, total: 40, frameMs: 15.2 }, opt), { pass: true, reasons: [] });
  assert.deepEqual(N.regressionGate({ passed: 39, total: 40, frameMs: 15.3 }, opt).reasons, ['테스트 1개 실패']);
  assert.deepEqual(N.regressionGate({ passed: 40, total: 40, frameMs: 19.4 }, opt).reasons, ['프레임 19.4ms > 16.7ms']);
});

test('shouldLetFailingBuildThroughWhenGateIsDisabled', () => {
  const r = N.regressionGate({ passed: 39, total: 40, frameMs: 19.4 }, { enabled: false, budgetMs: 16.7 });
  assert.equal(r.pass, true);
  assert.equal(r.reasons.length, 2);
});
