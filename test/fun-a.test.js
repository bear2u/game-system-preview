import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/core/fun-a.js';

// 결정론 난수 (draw.js의 rng와 같은 식, 테스트는 엔진을 불러오지 않는다)
const rng = (seed = 1) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// ---------- 가변 보상 ----------
test('shouldGiveSameKindAndAmountEveryOpenWhenRewardFixed', () => {
  const box = F.createRewardBox({ variable: false, rand: rng(3) });
  const got = Array.from({ length: 6 }, () => box.open());
  for (const r of got) assert.deepEqual(r, got[0]);
});

test('shouldVaryKindAndAmountWhenRewardVariable', () => {
  const box = F.createRewardBox({ variable: true, rand: rng(3) });
  const got = Array.from({ length: 20 }, () => box.open());
  assert.ok(new Set(got.map((r) => r.kind)).size >= 2, '종류가 바뀐다');
  assert.ok(new Set(got.map((r) => r.amount)).size >= 2, '양이 바뀐다');
});

test('shouldMatchFixedRewardAverageWhenVariableTableExpected', () => {
  assert.equal(F.expectedValue(F.REWARD_TABLE), F.FIXED_REWARD.value);
  const box = F.createRewardBox({ variable: true, rand: rng(9) });
  let sum = 0;
  for (let i = 0; i < 20000; i++) sum += box.open().value;
  assert.ok(Math.abs(sum / 20000 - F.FIXED_REWARD.value) < 0.3);
});

// ---------- 코어 루프 ----------
// 고리를 n바퀴 돌 때까지 프레임을 돌리고, 바퀴마다 필요했던 타수를 모은다
const runLaps = (closed, laps) => {
  const loop = F.createCoreLoop({ closed });
  for (let f = 0; f < 5000 && loop.lapsDone < laps; f++) loop.step();
  return loop;
};

test('shouldRaisePowerEachLapWhenLootFeedsUpgrade', () => {
  const loop = runLaps(true, 3);
  assert.equal(loop.power, 4);
  assert.deepEqual(loop.hitsLog, [3, 3, 3]);
});

test('shouldNeedMoreHitsEachLapWhenLoopIsBroken', () => {
  const loop = runLaps(false, 3);
  assert.equal(loop.power, 1);
  assert.equal(loop.gems, 3);
  assert.deepEqual(loop.hitsLog, [3, 5, 7]);
});

// ---------- 메타 루프 ----------
test('shouldReachSameDepthEveryRunWithoutMetaLoop', () => {
  const runs = F.playRuns({ meta: false, runs: 3 });
  assert.deepEqual(runs.map((r) => r.depth), [3, 3, 3]);
});

test('shouldReachDeeperEachRunWhenGearPersistsBetweenRuns', () => {
  const runs = F.playRuns({ meta: true, runs: 3 });
  assert.deepEqual(runs.map((r) => r.depth), [3, 4, 5]);
  assert.deepEqual(runs.map((r) => r.maxHp), [6, 9, 12]);
  assert.equal(runs[0].nextArea, '동굴');
});

// ---------- 시스템 기반 설계 ----------
const BARRIER = { id: '장벽', material: '나무' };
const CRATE = { id: '상자', material: '나무' };
const PUDDLE = { id: '웅덩이', material: '물' };

test('shouldReactOnlyToScriptedObjectAndElementWhenScripted', () => {
  assert.equal(F.applyElement(BARRIER, '불', { systemic: false })?.result, '탄다');
  assert.equal(F.applyElement(CRATE, '불', { systemic: false }), null);
  assert.equal(F.applyElement(PUDDLE, '전기', { systemic: false }), null);
});

test('shouldReactByMaterialRuleForAnyObjectWhenSystemic', () => {
  assert.equal(F.applyElement(CRATE, '불', { systemic: true })?.result, '탄다');
  assert.equal(F.applyElement({ id: '풀', material: '불' }, '물', { systemic: true })?.result, '꺼진다');
  assert.equal(F.applyElement(PUDDLE, '전기', { systemic: true })?.result, '감전');
  assert.equal(F.applyElement(PUDDLE, '불', { systemic: true }), null);
});

// ---------- 창발성 ----------
test('shouldSpreadFireToNeighborGrassCellOverTime', () => {
  const w = F.createEmergenceWorld({ interact: true, spreadEvery: 6 });
  w.ignite(0);
  for (let i = 0; i < 6; i++) w.step();
  assert.equal(w.cells[1].state, 'fire');
  assert.equal(w.cells[2].state, 'grass');
});

// 슬라임 바로 왼쪽 칸에 불을 붙이고 몇 프레임 돌린다
const slimeNearFire = (interact) => {
  const w = F.createEmergenceWorld({ interact });
  const i = w.cells.findIndex((c) => c.x > w.slime.x - 20);
  w.ignite(i);
  const x0 = w.slime.x;
  for (let k = 0; k < 10; k++) w.step();
  return { w, moved: w.slime.x - x0 };
};

test('shouldMoveSlimeAwayFromNearbyFireWhenRulesInteract', () => {
  const { w, moved } = slimeNearFire(true);
  assert.ok(moved > 5, `오른쪽으로 도망: ${moved}`);
  assert.ok(w.fired.has(2));
});

test('shouldIgnoreFireWhenRulesIsolated', () => {
  const { w, moved } = slimeNearFire(false);
  assert.equal(moved, 0);
  assert.equal(w.fired.has(2), false);
});

// ---------- 어포던스 ----------
test('shouldTryActionsInDefaultOrderWhenObjectLooksPlain', () => {
  assert.deepEqual(F.guessActions({ use: '누르기' }, false), ['밀기', '오르기', '누르기']);
});

test('shouldTryShapeHintedActionFirstWhenAffordanceShown', () => {
  assert.deepEqual(F.guessActions({ use: '오르기' }, true), ['오르기', '밀기', '누르기']);
  assert.equal(F.guessActions({ use: '누르기' }, true)[0], '누르기');
});

// ---------- 시그널 ----------
const PROPS = [{ x: 70 }, { x: 110 }, { x: 150 }, { x: 230, interactive: true }, { x: 190 }];

test('shouldSearchNearestFirstWhenNoSignal', () => {
  assert.deepEqual(F.visitOrder(PROPS, 30, false).map((p) => p.x), [70, 110, 150, 190, 230]);
});

test('shouldVisitGlowingObjectFirstWhenSignalOn', () => {
  assert.deepEqual(F.visitOrder(PROPS, 30, true).map((p) => p.x), [230, 70, 110, 150, 190]);
});

// ---------- 발견 가능성/비밀 ----------
const ATTN = F.playerAttention(12, rng(5));

test('shouldFindNoSecretWhenNoHint', () => {
  assert.equal(F.secretFinders(ATTN, 0).length, 0);
});

test('shouldFindSecretForEveryoneWhenEntranceObvious', () => {
  assert.equal(F.secretFinders(ATTN, 1).length, 12);
});

test('shouldFindSecretOnlyForAttentivePlayersWhenHinted', () => {
  const found = F.secretFinders(ATTN, 0.5);
  assert.ok(found.length > 0 && found.length < 12, `일부만: ${found.length}`);
  for (const i of found) assert.ok(ATTN[i] >= 0.5);
});

// ---------- 몰입 상태 (개념 그림의 구역 판정) ----------
test('shouldBeFlowWhenChallengeCloseToSkill', () => {
  assert.equal(F.flowZone(5, 5.5), '몰입');
});

test('shouldBeAnxietyWhenChallengeFarAboveSkill', () => {
  assert.equal(F.flowZone(2, 6), '불안');
});

test('shouldBeBoredomWhenChallengeFarBelowSkill', () => {
  assert.equal(F.flowZone(8, 3), '지루함');
});

// ---------- 내재적 동기 vs 외재적 동기 (개념 그림의 계속 여부 판정) ----------
test('shouldStopPlayingWhenRewardsRemovedAndIntrinsicLow', () => {
  const p = { intrinsic: 0.3, extrinsic: 1.0 };
  assert.equal(F.keepsPlaying(p, true), true);
  assert.equal(F.keepsPlaying(p, false), false);
});

test('shouldKeepPlayingWhenRewardsRemovedAndIntrinsicHigh', () => {
  assert.equal(F.keepsPlaying({ intrinsic: 1.3, extrinsic: 0.5 }, false), true);
});

// ---------- 숙련도 곡선 (개념 그림의 연습 곡선) ----------
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

test('shouldImproveFastEarlyAndSlowLateAlongMasteryCurve', () => {
  const seg = [0, 8, 16].map((s) => mean(Array.from({ length: 8 }, (_, i) => F.masteryCurve(s + i))));
  const g1 = seg[1] - seg[0], g2 = seg[2] - seg[1];
  assert.ok(g1 > g2 && g2 > 0, `${g1} > ${g2} > 0`);
});

test('shouldMeasureSuccessRatePerPracticeSegment', () => {
  assert.deepEqual(F.segmentRates([true, false, true, true, false, false, false, true], 4), [0.75, 0.25]);
});

// 횃불 한 번으로 시작한 불길이 슬라임을 낭떠러지로 모는지 (규칙 ①②③이 이어질 때만)
const burnFromLeftEdge = (interact) => {
  const w = F.createEmergenceWorld({ interact });
  w.ignite(0);
  for (let k = 0; k < 200; k++) w.step();
  return w;
};

test('shouldDriveSlimeOffLedgeWhenFireSpreadsAndRulesInteract', () => {
  assert.equal(burnFromLeftEdge(true).slime.fell, true);
  assert.equal(burnFromLeftEdge(false).slime.fell, false);
});
