import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/core/fun-b.js';

// 러버밴딩(난이도)
test('shouldSpeedUpTrailingRacerAndSlowLeaderWhenRubberbandOn', () => {
  const p = { strength: 0.004, max: 0.3 };
  assert.ok(F.rubberbandFactor(50, p) > 1);
  assert.ok(F.rubberbandFactor(-50, p) < 1);
  assert.equal(F.rubberbandFactor(1000, p), 1.3);
});

test('shouldKeepRaceGapSmallerWhenRubberbandOn', () => {
  const run = (rb) => {
    const r = F.createRace({ playerSpeed: 1.1, rivalSpeed: 1.4, finish: 260, rubberband: rb });
    for (let f = 0; f < 200; f++) F.stepRace(r, { go: !(f >= 60 && f < 90) });
    return Math.abs(r.rival.x - r.player.x);
  };
  assert.ok(run({ strength: 0.008, max: 0.35 }) < run({ strength: 0, max: 0 }) / 2);
});

// 위험 대비 보상
test('shouldPreferSafeRouteWhenRiskyRewardDoesNotGrowWithRisk', () => {
  assert.equal(F.betterRoute({ p: 1, reward: 1 }, { p: 0.6, reward: 1 }), 'safe');
  assert.equal(F.betterRoute({ p: 1, reward: 1 }, { p: 0.6, reward: 2 }), 'risky');
});

test('shouldHitRunnerOnlyWhenSawOverlapsBody', () => {
  const body = { x: 100, y: 50, w: 14, h: 30 };
  assert.equal(F.circleHitsRect({ x: 107, y: 45, r: 8 }, body), true);
  assert.equal(F.circleHitsRect({ x: 107, y: 30, r: 8 }, body), false);
});

// 난이도 곡선/페이싱 (가상 플레이어 피로 모델)
test('shouldBuildFatigueWhileIntenseAndRecoverDuringRest', () => {
  const m = { threshold: 0.5, gain: 0.04, recover: 0.05 };
  const up = F.stepFatigue(0.2, 0.9, m);
  assert.ok(up > 0.2);
  assert.ok(F.stepFatigue(up, 0.2, m) < up);
  assert.equal(F.stepFatigue(0, 0.1, m), 0);
});

test('shouldMakeSimulatedPlayerQuitOnSteadyRampButFinishWithRests', () => {
  const m = { threshold: 0.5, gain: 0.042, recover: 0.05 };
  const ramp = F.runPacing(F.PACING.ramp, 24, m);
  const wave = F.runPacing(F.PACING.wave, 24, m);
  assert.notEqual(ramp.quitAt, null);
  assert.equal(wave.quitAt, null);
  assert.equal(Math.max(...F.PACING.ramp), Math.max(...F.PACING.wave));
});

// 의미 있는 선택
test('shouldMarkOptionDominatedWhenOtherIsAtLeastAsGoodEverywhere', () => {
  const a = { 공격: 8, 방어: 5, 속도: 6 };
  assert.equal(F.isDominated({ 공격: 5, 방어: 4, 속도: 6 }, a), true);
  assert.equal(F.isDominated({ 공격: 4, 방어: 9, 속도: 3 }, a), false);
});

test('shouldListWhatIsGivenUpForEachOptionOfMeaningfulChoice', () => {
  const t = F.tradeoff({ 공격: 9, 방어: 3 }, { 공격: 4, 방어: 9 });
  assert.deepEqual(t, { gains: [['공격', 5]], losses: [['방어', -6]] });
});

// 플레이어 주도권
const DOOR_ONLY = [{ from: 'start', to: 'gate', via: '레버' }, { from: 'gate', to: 'goal', via: '문' }];
const OPEN = [...DOOR_ONLY, { from: 'start', to: 'goal', via: '상자' }, { from: 'start', to: 'goal', via: '굴' }];

test('shouldFindOnlyOneRouteWhenLevelHasSingleDoor', () => {
  assert.deepEqual(F.enumerateRoutes(DOOR_ONLY, 'start', 'goal'), [['레버', '문']]);
});

test('shouldLetPlayersWithDifferentTastesTakeDifferentRoutesWhenLevelOffersOptions', () => {
  const tastes = ['상자', '굴', '레버'];
  const pick = (edges) => tastes.map((t) => F.pickRoute(F.enumerateRoutes(edges, 'start', 'goal'), t).join('>'));
  assert.equal(new Set(pick(OPEN)).size, 3);
  assert.equal(new Set(pick(DOOR_ONLY)).size, 1);
});

// 플레이어 표현
test('shouldCountLoadoutsAsProductOfSlotOptions', () => {
  assert.equal(F.loadoutCount({ 무기: ['검', '활', '지팡이'], 모자: ['없음', '투구', '깃털'], 색: ['빨강', '파랑', '초록', '노랑'] }), 36);
  assert.equal(F.loadoutCount({ 무기: ['검'], 모자: ['없음'] }), 1);
});

test('shouldGiveEachPlayerOwnLookOnlyWhenSlotsOfferChoices', () => {
  const tastes = [{ 무기: '활', 색: '초록' }, { 무기: '지팡이', 색: '파랑' }, { 무기: '검', 색: '빨강' }];
  const rich = { 무기: ['검', '활', '지팡이'], 색: ['빨강', '파랑', '초록'] };
  const poor = { 무기: ['검'], 색: ['기본'] };
  const looks = (slots) => F.distinctLooks(tastes.map((t) => F.buildLoadout(slots, t)));
  assert.equal(looks(rich), 3);
  assert.equal(looks(poor), 1);
});

// 샌드박스/토이박스
test('shouldStackBlockOnTopOfColumn', () => {
  const sb = F.createSandbox({ base: [0, 0, 0, 0], maxLevel: 6 });
  assert.equal(F.placeBlock(sb, 1), 'placed');
  F.placeBlock(sb, 1);
  assert.deepEqual(F.levels(sb), [0, 2, 0, 0]);
});

test('shouldRejectBlockOutsideAllowedColumnsInGoalMode', () => {
  const sb = F.createSandbox({ base: [0, -1, 0], maxLevel: 6, allowed: [1], goalLevel: 0 });
  assert.equal(F.placeBlock(sb, 0), 'rejected');
  assert.equal(F.placeBlock(sb, 1), 'placed');
  assert.equal(F.placeBlock(sb, 1), 'rejected');
});

test('shouldToppleTopBlockOntoLowerNeighbourUntilStable', () => {
  const sb = F.createSandbox({ base: [0, 0, 0, 0, 0], maxLevel: 9 });
  for (let i = 0; i < 5; i++) F.placeBlock(sb, 2);
  let moves = 0;
  while (F.toppleStep(sb)) moves++;
  const lv = F.levels(sb);
  assert.ok(moves > 0);
  assert.equal(lv.reduce((a, b) => a + b, 0), 5);
  for (let i = 1; i < lv.length; i++) assert.ok(Math.abs(lv[i] - lv[i - 1]) < 3);
});

// 환경 스토리텔링
test('shouldNoticeClueOnlyWhenHeroComesWithinRadius', () => {
  const clues = [{ id: 'chair', x: 100 }, { id: 'prints', x: 250 }];
  const seen = F.noticeClues(clues, 70, 40, new Set());
  assert.deepEqual([...seen], ['chair']);
  assert.deepEqual([...F.noticeClues(clues, 240, 40, seen)], ['chair', 'prints']);
});

// 주변 생명감
test('shouldKeepWanderingCritterInsideItsPen', () => {
  let r = 0.1;
  const rand = () => (r = (r * 9301 + 49297) % 233280 / 233280);
  const c = { x: 50, vx: 1 };
  for (let i = 0; i < 500; i++) {
    F.wanderStep(c, rand, { x0: 40, x1: 80 });
    assert.ok(c.x >= 40 && c.x <= 80);
  }
});

// 관심 지점 밀도
test('shouldReportLongestStretchWithoutPoi', () => {
  assert.equal(F.maxGap([20, 40, 60, 260], 300), 200);
  assert.equal(F.maxGap([50, 100, 150, 200, 250], 300), 50);
});

test('shouldResetBoredomWhenPassingPoiAndCapAtOne', () => {
  assert.equal(F.stepBoredom(0.6, true, 0.1), 0);
  assert.equal(F.stepBoredom(0.95, false, 0.1), 1);
});

// 위니/랜드마크
test('shouldSeeTallLandmarkFromFartherThanLowBuilding', () => {
  const o = { base: 40, perHeight: 4 };
  assert.equal(F.sightRange(4, o), 56);
  assert.equal(F.sightRange(60, o), 280);
});

test('shouldHeadStraightToLandmarkOnlyWhenItIsInSight', () => {
  const o = { base: 40, perHeight: 4, speed: 1 };
  const rand = () => 0.9;
  const tall = F.steerToward({ x: 0, y: 0, heading: 0 }, { x: 0, y: 200, h: 60 }, rand, o);
  assert.ok(Math.abs(tall.heading - Math.PI / 2) < 1e-9);
  assert.equal(tall.sees, true);
  const low = F.steerToward({ x: 0, y: 0, heading: 0 }, { x: 0, y: 200, h: 4 }, rand, o);
  assert.equal(low.sees, false);
  assert.notEqual(low.heading, Math.PI / 2);
});
