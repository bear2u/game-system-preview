import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/core/fun-c.js';
import { rng } from '../src/engine/draw.js';

// 디제틱 UI
test('shouldLightOneLampPerRemainingRound', () => {
  assert.deepEqual(F.ammoLights(2, 4), [true, true, false, false]);
});

test('shouldRefillAmmoAfterReloadFramesWhenEmpty', () => {
  const g = F.createGun({ max: 2, reloadFrames: 3 });
  assert.equal(g.fire(), true);
  assert.equal(g.fire(), true);
  assert.equal(g.fire(), false);
  g.tick(); g.tick();
  assert.equal(g.ammo, 0);
  g.tick();
  assert.equal(g.ammo, 2);
});

// 수집/수집 완료주의
test('shouldListMissingItemsWhenNotAllCollected', () => {
  const c = F.createCollection(['a', 'b', 'c']);
  c.collect('b');
  assert.deepEqual(c.progress(), { got: 1, total: 3, missing: ['a', 'c'], complete: false });
});

test('shouldCountEachItemOnceAndCompleteWhenAllCollected', () => {
  const c = F.createCollection(['a', 'b']);
  assert.equal(c.collect('a'), true);
  assert.equal(c.collect('a'), false);
  c.collect('b');
  assert.equal(c.progress().complete, true);
});

// 일일 리듬/낮과 밤의 일과
const DAY = [{ from: 6, to: 9, place: 'home' }, { from: 9, to: 18, place: 'market' }, { from: 18, to: 6, place: 'home' }];
test('shouldPickActivityWhoseHoursContainCurrentHour', () => {
  assert.equal(F.scheduleAt(DAY, 12).place, 'market');
  assert.equal(F.scheduleAt(DAY, 7.5).place, 'home');
});

test('shouldPickOvernightActivityWhenRangeWrapsPastMidnight', () => {
  assert.equal(F.scheduleAt(DAY, 23).place, 'home');
  assert.equal(F.scheduleAt(DAY, 2).place, 'home');
});

test('shouldBeFullDaylightAtNoonAndDarkAtMidnight', () => {
  assert.equal(F.daylight(12), 1);
  assert.equal(F.daylight(0), 0);
  assert.ok(F.daylight(18) > 0 && F.daylight(18) < 1);
});

// 사진 모드
test('shouldPauseWorldAndHideHudWhenPhotoModeEntered', () => {
  const p = F.createPhotoMode({ range: 50 });
  p.enter({ x: 100, y: 80 });
  assert.deepEqual({ paused: p.paused, hud: p.hudVisible, cam: p.cam }, { paused: true, hud: false, cam: { x: 100, y: 80 } });
});

test('shouldClampCameraWithinRangeOfPlayerInPhotoMode', () => {
  const p = F.createPhotoMode({ range: 50 });
  p.enter({ x: 100, y: 80 });
  p.move(30, 0);
  assert.deepEqual(p.cam, { x: 130, y: 80 });
  p.move(40, 0);
  assert.deepEqual(p.cam, { x: 150, y: 80 });
});

// 브레드크럼
test('shouldPlaceCrumbsEverySpacingAlongPath', () => {
  const pts = F.placeCrumbs([{ x: 0, y: 0 }, { x: 30, y: 0 }, { x: 30, y: 20 }], 10);
  assert.deepEqual(pts, [{ x: 10, y: 0 }, { x: 20, y: 0 }, { x: 30, y: 0 }, { x: 30, y: 10 }, { x: 30, y: 20 }]);
});

test('shouldTargetNearestCrumbInsideViewOrNothing', () => {
  const crumbs = [{ x: 50, y: 0 }, { x: 20, y: 0 }, { x: 200, y: 0 }];
  assert.deepEqual(F.nearestVisible({ x: 0, y: 0 }, crumbs, 60), { x: 20, y: 0 });
  assert.equal(F.nearestVisible({ x: 0, y: 0 }, [{ x: 200, y: 0 }], 60), null);
});

// 황금 경로
test('shouldPickBranchByCumulativeAppeal', () => {
  assert.equal(F.pickBranch([3, 1], 0.5), 0);
  assert.equal(F.pickBranch([3, 1], 0.8), 1);
});

test('shouldWalkGraphUntilNodeWithoutExits', () => {
  const g = { S: [{ to: 'A', appeal: 3 }, { to: 'B', appeal: 1 }], A: [{ to: 'E', appeal: 1 }] };
  const draws = [0.9, 0.1];
  assert.deepEqual(F.walkRoute(g, 'S', () => draws.shift()), ['S', 'B']);
  assert.deepEqual(F.walkRoute(g, 'S', () => 0.1), ['S', 'A', 'E']);
});

test('shouldSendMorePlayersAlongWholeGoldenRouteWhenItIsMoreAppealing', () => {
  const chain = (gold) => ({
    S: [{ to: 'A', appeal: gold }, { to: 'x1', appeal: 1 }],
    A: [{ to: 'B', appeal: gold }, { to: 'x2', appeal: 1 }],
    B: [{ to: 'E', appeal: gold }, { to: 'x3', appeal: 1 }],
  });
  const rate = (gold) => {
    let n = 0;
    for (let i = 0; i < 2000; i++) if (F.walkRoute(chain(gold), 'S', rng(i)).includes('E')) n++;
    return n / 2000;
  };
  assert.ok(Math.abs(rate(1) - 0.125) < 0.03);
  assert.ok(Math.abs(rate(5) - (5 / 6) ** 3) < 0.03);
});

// 온보딩/첫 사용자 경험(FTUE)
test('shouldDropMorePlayersWhenStageTeachesManySkillsAtOnce', () => {
  assert.equal(F.stageDropRate({ newSkills: 1, danger: 0 }), 0.02);
  assert.equal(F.stageDropRate({ newSkills: 8, danger: 0 }), 0.37);
});

test('shouldReturnRemainingPlayersAfterEachStage', () => {
  const stages = [{ newSkills: 8 }, { danger: 1 }];
  assert.deepEqual(F.retention(stages, 100), [63, 55]);
});

// 실행을 통한 학습
test('shouldHalveTimingErrorWithEachAttemptMade', () => {
  const L = { first: 60, best: 10, rate: 0.5 };
  assert.deepEqual([0, 1, 2].map((n) => F.jumpLead(n, L)), [60, 35, 22.5]);
});

// 사회적 존재감
test('shouldGreetOnlyOnceWhenPlayerEntersRadius', () => {
  const m = F.createNpcMind({ radius: 40 });
  const greets = [200, 130, 120, 110, 200, 120].map((px) => m.see(100, px).greet);
  assert.deepEqual(greets, [false, true, false, false, false, false]);
});

test('shouldFacePlayerSideWhileNear', () => {
  const m = F.createNpcMind({ radius: 40 });
  assert.equal(m.see(100, 70).face, -1);
  assert.equal(m.see(100, 130).face, 1);
  assert.equal(m.see(100, 300).face, null);
});

// 재플레이성
test('shouldReportWhichOfChoiceResultDiscoveryDifferBetweenRuns', () => {
  const a = { choices: ['위'], ending: '구출', found: ['보석'] };
  assert.deepEqual(F.replayDiff(a, { choices: ['위'], ending: '구출', found: ['보석'] }), { choice: false, result: false, discovery: false, count: 0 });
  assert.deepEqual(F.replayDiff(a, { choices: ['아래'], ending: '탈출', found: ['보석', '비밀 방'] }), { choice: true, result: true, discovery: true, count: 3 });
});
