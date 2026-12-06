import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fittsTime, hickTime, cancelScreens, cancelOutcome, useItem, visibleFeatures, cueStrength, contrastRatio, attentionOrder, groupByGap } from '../src/core/ui-a.js';

test('shouldKeepFittsTimeWhenDistanceAndWidthBothDouble', () => {
  const t = fittsTime(200, 20, { a: 100, b: 150 });
  assert.ok(Math.abs(t - (100 + 150 * Math.log2(11))) < 1e-9);
  assert.equal(fittsTime(400, 40, { a: 100, b: 150 }), t);
});

test('shouldAddExactlyBWhenChoicesGrowFromThreeToSeven', () => {
  const k = { a: 200, b: 150 };
  assert.equal(hickTime(3, k), 200 + 150 * 2);
  assert.equal(hickTime(7, k) - hickTime(3, k), 150);
});

test('shouldCloseEveryScreenWithSameKeyWhenConsistent', () => {
  const screens = cancelScreens(true);
  assert.equal(screens.length, 3);
  for (const sc of screens) assert.deepEqual(cancelOutcome(sc, 'B', { searchMs: 1000 }), { action: 'close', mistake: false, closeMs: 0 });
});

test('shouldCauseMistakeAndSearchTimeWhenScreenRemapsCancelKey', () => {
  const [inv, shop, settings] = cancelScreens(false);
  assert.equal(cancelOutcome(inv, 'B', { searchMs: 1000 }).action, 'close');
  assert.deepEqual(cancelOutcome(shop, 'B', { searchMs: 1000 }), { action: 'buy', mistake: true, closeMs: 1000 });
  assert.equal(cancelOutcome(settings, 'B', { searchMs: 1000 }).action, 'reset');
});

const SLOTS = ['방패', '물약', '폭탄', '횃불'];
const MS = { lookMs: 400, recallMs: 300, helpMs: 1000 };

test('shouldPickRightSlotInOneTryWhenIconsAreVisible', () => {
  const r = useItem({ need: '물약', slots: SLOTS, showIcons: true, memory: { 물약: 0 }, ...MS });
  assert.deepEqual(r.presses, [1]);
  assert.equal(r.mistakes, 0);
  assert.equal(r.ms, 400);
});

test('shouldUseWrongItemThenOpenHelpWhenRecalledSlotIsWrong', () => {
  const r = useItem({ need: '물약', slots: SLOTS, showIcons: false, memory: { 물약: 0 }, ...MS });
  assert.deepEqual(r.presses, [0, 1]);
  assert.equal(r.mistakes, 1);
  assert.equal(r.help, true);
  assert.equal(r.ms, 300 + 1000 + 400);
});

test('shouldBeFastestWhenRecalledSlotIsRight', () => {
  const r = useItem({ need: '폭탄', slots: SLOTS, showIcons: false, memory: { 폭탄: 2 }, ...MS });
  assert.deepEqual(r, { presses: [2], mistakes: 0, help: false, ms: 300 });
});

test('shouldOpenHelpWithoutMistakeWhenSlotIsForgotten', () => {
  const r = useItem({ need: '방패', slots: SLOTS, showIcons: false, memory: {}, ...MS });
  assert.deepEqual(r, { presses: [0], mistakes: 0, help: true, ms: 1000 + 400 });
});

const UNLOCKS = { 이동: 1, 공격: 1, 제작: 2, 강화: 3, 길드: 4, 거래: 4, 펫: 5, 업적: 5 };

test('shouldShowOnlyMoveAndAttackAtStageOneWhenProgressive', () => {
  assert.deepEqual(visibleFeatures(1, { progressive: true, unlocks: UNLOCKS }), ['이동', '공격']);
});

test('shouldAddCraftingAtStageTwoWhenProgressive', () => {
  assert.deepEqual(visibleFeatures(2, { progressive: true, unlocks: UNLOCKS }), ['이동', '공격', '제작']);
});

test('shouldShowAllFeaturesFromStageOneWhenNotProgressive', () => {
  assert.equal(visibleFeatures(1, { progressive: false, unlocks: UNLOCKS }).length, 8);
});

test('shouldFadeCueLinearlyToZeroAtRadius', () => {
  assert.equal(cueStrength(0, 160), 1);
  assert.equal(cueStrength(40, 160), 0.75);
  assert.equal(cueStrength(160, 160), 0);
  assert.equal(cueStrength(300, 160), 0);
});

test('shouldComputeWcagContrastRatio', () => {
  assert.equal(contrastRatio('#000000', '#ffffff'), 21);
  assert.equal(contrastRatio('#777777', '#777777'), 1);
});

test('shouldRankLargerHigherContrastElementFirst', () => {
  const bg = '#2a303b';
  const els = [
    { name: '채팅', size: 8, color: '#5b616e' },
    { name: '체력', size: 16, color: '#ff6369' },
    { name: '탄약', size: 11, color: '#8b93a7' },
  ];
  assert.deepEqual(attentionOrder(els, bg).map((e) => e.name), ['체력', '탄약', '채팅']);
});

test('shouldKeepReadingOrderWhenAllElementsLookAlike', () => {
  const els = ['채팅', '퀘스트', '체력'].map((name) => ({ name, size: 9, color: '#8b93a7' }));
  assert.deepEqual(attentionOrder(els, '#2a303b').map((e) => e.name), ['채팅', '퀘스트', '체력']);
});

// 버튼: x(왼쪽), w(폭). 사이 간격이 maxGap보다 넓으면 다른 묶음으로 본다
test('shouldSplitButtonsWhereGapIsWiderThanThreshold', () => {
  const xs = [0, 40, 80, 144, 184, 224].map((x) => ({ x, w: 34 }));
  assert.deepEqual(groupByGap(xs, 12).map((g) => g.length), [3, 3]);
});

test('shouldKeepOneGroupWhenButtonsAreEvenlySpaced', () => {
  const xs = [0, 46, 92, 138, 184, 230].map((x) => ({ x, w: 40 }));
  assert.deepEqual(groupByGap(xs, 12).map((g) => g.length), [6]);
});
