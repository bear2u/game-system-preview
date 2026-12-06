import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../src/core/prod.js';

// 회귀 이분 탐색
test('shouldFindFirstBadCommitInFiveChecksWhenBisectingThirtyTwoCommits', () => {
  const isBad = (i) => i >= 23;
  const r = P.bisect(32, isBad);
  assert.equal(r.culprit, 23);
  assert.equal(r.checks.length, 5);
});

test('shouldNeedAsManyChecksAsCulpritIndexWhenSearchingSequentially', () => {
  const r = P.linearSearch(32, (i) => i >= 23);
  assert.equal(r.culprit, 23);
  assert.equal(r.checks.length, 23);
});

test('shouldFailJumpCheckOnlyInBuildsThatIncludeGravityTypoCommit', () => {
  const base = { jumpV: 7, gravity: 0.35 };
  const commits = Array.from({ length: 32 }, (_, i) => (i === 22 ? { gravity: 0.7 } : { note: i }));
  const bad = (i) => !P.jumpClears(P.buildAt(base, commits, i), 48);
  assert.equal(bad(0), false);
  assert.equal(bad(22), false);
  assert.equal(bad(23), true);
  assert.equal(bad(32), true);
});

// 킬 스위치/기능 플래그
const runGame = (frames, { flagged, offAt }) => {
  const g = P.createGame({ mem: 30, memMax: 100, leak: 0.5 });
  const flags = { snowEvent: true };
  for (let f = 0; f < frames; f++) {
    if (f === offAt) flags.snowEvent = false;
    P.tickGame(g, flags, { flagged });
  }
  return g;
};

test('shouldCrashWhenLeakyEventHasNoFeatureFlag', () => {
  const g = runGame(200, { flagged: false, offAt: 60 });
  assert.equal(g.alive, false);
  assert.equal(g.crashAt, 139); // 140번째 프레임(0부터 셈)에 30 + 0.5×140 = 100
});

test('shouldKeepGameRunningAndFreeEventMemoryWhenKillSwitchTurnsFlagOff', () => {
  const g = runGame(200, { flagged: true, offAt: 60 });
  assert.equal(g.alive, true);
  assert.equal(g.coins, 200);
  assert.equal(g.snow, 0);
  assert.equal(g.mem, 30);
});

// 텔레메트리/히트맵
test('shouldCountEventsPerCellWhenBinningPositions', () => {
  const heat = P.createHeatmap({ w: 40, h: 20, cell: 10 });
  for (const [x, y] of [[1, 1], [9, 9], [15, 2], [39, 19], [50, 5]]) P.addEvent(heat, x, y);
  assert.equal(heat.counts[0], 2);
  assert.equal(heat.counts[1], 1);
  assert.equal(heat.counts[1 * 4 + 3], 1);
  assert.equal(heat.total, 4); // 지도 밖 점은 버린다
  assert.deepEqual(P.hottest(heat), { cx: 0, cy: 0, count: 2 });
});

test('shouldPutMostDeathsOnNarrowBridgeCellWhenVirtualPlayersCrossLavaRoom', () => {
  const { deaths, arrived } = P.runCrowd(P.LAVA_ROOM, 40, 7);
  const heat = P.createHeatmap(P.LAVA_ROOM.heat);
  for (const d of deaths) P.addEvent(heat, d.x, d.y);
  const hot = P.hottest(heat);
  const nb = P.LAVA_ROOM.narrow;
  const cx = (hot.cx + 0.5) * heat.cell, cy = (hot.cy + 0.5) * heat.cell;
  assert.ok(cx > nb.x0 - 10 && cx < nb.x1 + 10, `hot x ${cx}`);
  assert.ok(Math.abs(cy - P.LAVA_ROOM.bridgeY) <= 10, `hot y ${cy}`);
  const near = deaths.filter((d) => d.x > nb.x0 - 10 && d.x < nb.x1 + 10 && Math.abs(d.y - P.LAVA_ROOM.bridgeY) <= 10).length;
  assert.ok(near * 2 >= deaths.length, `${near}/${deaths.length}`);
  assert.equal(deaths.length + arrived, 40);
  assert.ok(deaths.length >= 8);
});

// 시각적 회귀 테스트
test('shouldCountOnlyPixelsBeyondToleranceWhenComparingScreens', () => {
  const a = P.makeImage(4, 2, [10, 10, 10]);
  const b = P.makeImage(4, 2, [10, 10, 10]);
  P.setPixel(b, 0, 0, [13, 10, 10]); // 3 차이: 허용 오차 안
  P.setPixel(b, 3, 1, [90, 10, 10]); // 80 차이
  const loose = P.diffImages(a, b, { tol: 8, cell: 2 });
  assert.equal(loose.changed, 1);
  assert.equal(loose.ratio, 1 / 8);
  assert.deepEqual(loose.cells, [{ cx: 1, cy: 0, count: 1 }]);
  assert.equal(P.diffImages(a, b, { tol: 0, cell: 2 }).changed, 2);
});

test('shouldPassDriverNoiseBuildWithToleranceButFailItWithExactCompare', () => {
  const base = P.renderHud(1), noisy = P.renderHud(2);
  const exact = P.visualCheck(base, noisy, P.VR_EXACT);
  const tuned = P.visualCheck(base, noisy, P.VR_TUNED);
  assert.equal(exact.pass, false);
  assert.ok(exact.ratio > 0.5, `${exact.ratio}`);
  assert.equal(tuned.pass, true);
  assert.equal(tuned.changed, 0);
});

test('shouldFailHudShiftBuildAndMarkHudCellsEvenWithTolerance', () => {
  const r = P.visualCheck(P.renderHud(1), P.renderHud(3), P.VR_TUNED);
  assert.equal(r.pass, false);
  assert.ok(r.ratio > P.VR_TUNED.threshold);
  assert.ok(r.cells.length > 0);
  assert.ok(r.cells.every((c) => c.cy <= 2), JSON.stringify(r.cells)); // 바뀐 칸은 화면 위쪽 HUD 줄에만 있다
});

// 크래시 리포팅
test('shouldGroupCrashesByTopFrameIgnoringAddressesAndSortByCount', () => {
  const reports = [
    { error: 'NullReference', stack: ['Inventory.open (inv.js:212:7)', 'Menu.click (menu.js:40:3)'], build: '1.4.2', device: 'Galaxy A12' },
    { error: 'NullReference', stack: ['Inventory.open (inv.js:212:9)', 'Hotkey.press (key.js:8:1)'], build: '1.4.2', device: 'iPhone 11' },
    { error: 'OutOfMemory', stack: ['Texture.load (tex.js:88:2)'], build: '1.4.1', device: 'Galaxy A12' },
    { error: 'NullReference', stack: ['Inventory.open (inv.js:214:1)'], build: '1.4.2', device: 'Galaxy A12' },
  ];
  const groups = P.groupCrashes(reports);
  assert.deepEqual(groups.map((g) => [g.sig, g.count]), [['NullReference @ Inventory.open', 3], ['OutOfMemory @ Texture.load', 1]]);
  assert.deepEqual(groups[0].builds, { '1.4.2': 3 });
  assert.deepEqual(groups[0].devices, { 'Galaxy A12': 2, 'iPhone 11': 1 });
});

// 플레이테스트
test('shouldRankZonesByHowManyTestersGotStuckWhenSummarizingPlaytest', () => {
  const obs = [
    { player: 1, zone: '열쇠 찾기', retries: 5 }, { player: 2, zone: '열쇠 찾기', retries: 4 }, { player: 3, zone: '열쇠 찾기', retries: 0 },
    { player: 1, zone: '이단 점프', retries: 3 }, { player: 2, zone: '이단 점프', retries: 1 },
    { player: 1, zone: '보스', retries: 1 }, { player: 3, zone: '보스', retries: 2 },
  ];
  assert.deepEqual(P.rankStuckZones(obs, 3), [
    { zone: '열쇠 찾기', stuck: 2, retries: 9 },
    { zone: '이단 점프', stuck: 1, retries: 4 },
    { zone: '보스', stuck: 0, retries: 3 },
  ]);
});

// 블라인드 리뷰
test('shouldRankByWorkQualityOnlyWhenAuthorIsHiddenFromReviewer', () => {
  const entries = [
    { id: 'A', author: '팀장', quality: 5 },
    { id: 'B', author: '신입', quality: 8 },
    { id: 'C', author: '외주', quality: 6 },
  ];
  const bias = { 팀장: 3, 신입: -2, 외주: -1 };
  const open = P.reviewScores(entries, { blind: false, bias });
  const blind = P.reviewScores(entries, { blind: true, bias });
  assert.deepEqual(open.map((e) => [e.id, e.score]), [['A', 8], ['B', 6], ['C', 5]]);
  assert.deepEqual(blind.map((e) => [e.id, e.score]), [['B', 8], ['C', 6], ['A', 5]]);
});

// 참조 매칭(사진 타깃)
test('shouldShrinkColorGapEveryPassWhenGainIsMatchedToPhotoMean', () => {
  const scene = [128, 140, 150], photo = [200, 130, 90];
  let gain = [1, 1, 1];
  const gaps = [P.colorGap(P.grade(scene, gain), photo)];
  for (let i = 0; i < 4; i++) {
    gain = P.matchGain(gain, scene, photo);
    gaps.push(P.colorGap(P.grade(scene, gain), photo));
  }
  for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i] < gaps[i - 1], gaps.join(' '));
  assert.ok(gaps.at(-1) < gaps[0] * 0.1, gaps.join(' '));
});

// 룩 개발
test('shouldPullMismatchedAssetsToOneMoodWhenSameLookIsApplied', () => {
  const assets = [[240, 120, 40], [60, 200, 90], [90, 120, 250], [230, 200, 160]];
  const look = { tint: [150, 180, 210], amount: 0.5, sat: 0.25, contrast: 1.1 };
  const before = P.warmSpread(assets);
  const after = P.warmSpread(assets.map((c) => P.applyLook(c, look)));
  assert.ok(after < before / 3, `${before} → ${after}`);
  assert.ok(assets.map((c) => P.applyLook(c, look)).every((c) => c[2] >= c[0]), '차가운 룩: 파랑이 빨강 이상');
});

test('shouldFindCulpritInFiveChecksVersusTwentyThreeWithBisectDemoCommits', async () => {
  const { BIS } = await import('../demos/prod-bisect.js');
  const b = P.bisect(BIS.N, BIS.isBad), l = P.linearSearch(BIS.N, BIS.isBad);
  assert.deepEqual([b.culprit, b.checks.length], [23, 5]);
  assert.deepEqual([l.culprit, l.checks.length], [23, 23]);
  assert.deepEqual(b.checks.map((c) => c.commit), [16, 24, 20, 22, 23]);
});

test('shouldCollapseManyRawStacksIntoThreeCausesWithCrashDemoReports', async () => {
  const { REPORTS } = await import('../demos/prod-crash-report.js');
  const groups = P.groupCrashes(REPORTS);
  assert.deepEqual(groups.map((g) => g.count), [24, 11, 5]);
  assert.equal(groups[0].sig, 'NullReference @ Inventory.open');
  assert.deepEqual(groups[1].devices, { 'Galaxy A12': 11 });
  assert.ok(new Set(REPORTS.map((r) => r.stack[0])).size > 10);
});

// 데모에 나오는 숫자 검증
test('shouldCrashOnlyUnflaggedGameAtFrame139WithKillSwitchDemoTiming', async () => {
  const { KS } = await import('../demos/prod-kill-switch.js');
  const run = (flagged) => {
    const g = P.createGame(KS.GAME), flags = { snowEvent: true };
    for (let f = 0; f < 230; f++) { if (f === KS.KILL_AT) flags.snowEvent = false; P.tickGame(g, flags, { flagged }); }
    return g;
  };
  assert.deepEqual([run(false).alive, run(false).crashAt], [false, 139]);
  assert.deepEqual([run(true).alive, run(true).mem], [true, 30]);
});

test('shouldShowThirteenOfEighteenDeathsInOneBridgeCellWithHeatmapDemoCrowd', async () => {
  const { HEAT } = await import('../demos/prod-heatmap.js');
  const { deaths, arrived } = P.runCrowd(P.LAVA_ROOM, HEAT.N, HEAT.SEED);
  const heat = P.createHeatmap(P.LAVA_ROOM.heat);
  for (const d of deaths) P.addEvent(heat, d.x, d.y);
  assert.deepEqual([arrived, deaths.length], [22, 18]);
  assert.deepEqual(P.hottest(heat), { cx: 14, cy: 7, count: 13 });
});

test('shouldPickTeamLeadOpenlyButBestWorkBlindInBlindReviewDemo', async () => {
  const { BLIND } = await import('../demos/prod-blind-review.js');
  assert.equal(P.reviewScores(BLIND.ENTRIES, { blind: false, bias: BLIND.BIAS })[0].author, '팀장');
  assert.equal(P.reviewScores(BLIND.ENTRIES, { blind: true, bias: BLIND.BIAS })[0].author, '신입');
});

test('shouldCloseGapToSevenWithPhotoButOnlyToSeventyTwoFromMemoryInReferenceDemo', async () => {
  const { REF } = await import('../demos/prod-reference-match.js');
  let ref = [1, 1, 1], mem = [1, 1, 1];
  for (let i = 0; i < REF.passes; i++) { ref = P.matchGain(ref, REF.SCENE, REF.PHOTO); mem = mem.map((g, c) => g * REF.BY_MEMORY[c]); }
  assert.equal(Math.round(P.colorGap(REF.SCENE, REF.PHOTO)), 153);
  assert.equal(Math.round(P.colorGap(P.grade(REF.SCENE, ref), REF.PHOTO)), 7);
  assert.equal(Math.round(P.colorGap(P.grade(REF.SCENE, mem), REF.PHOTO)), 72);
});

test('shouldCutWarmCoolSpreadFrom107To16WithOneLookInLookdevDemo', async () => {
  const { LOOKDEV } = await import('../demos/prod-lookdev.js');
  const raw = LOOKDEV.ASSETS.map((a) => a.rgb);
  assert.equal(Math.round(P.warmSpread(raw)), 107);
  assert.equal(Math.round(P.warmSpread(raw.map((c) => P.applyLook(c, LOOKDEV.LOOK)))), 16);
});

test('shouldRankKeyHuntFirstWithFourOfFiveStuckInPlaytestDemo', async () => {
  const { PLAYTEST: T } = await import('../demos/prod-playtest.js');
  assert.deepEqual(P.rankStuckZones(T.toObs(T.TESTERS), T.STUCK_AT).map((z) => [z.zone, z.stuck, z.retries]), [['열쇠 찾기', 4, 18], ['이단 점프', 2, 9], ['보스', 0, 6]]);
  assert.ok(P.rankStuckZones(T.toObs(T.DEV), T.STUCK_AT).every((z) => z.stuck === 0));
});

test('shouldFlagNoisyBuildOnlyWithExactCompareAndHudBuildWithBothInVisualDemo', () => {
  const base = P.renderHud(1);
  const r = (b, rule) => P.visualCheck(base, P.renderHud(b), rule);
  assert.deepEqual([r(2, P.VR_EXACT).changed, r(3, P.VR_EXACT).changed], [4438, 4516]);
  assert.deepEqual([r(2, P.VR_TUNED).changed, r(3, P.VR_TUNED).changed, r(3, P.VR_TUNED).cells.length], [0, 500, 21]);
});
