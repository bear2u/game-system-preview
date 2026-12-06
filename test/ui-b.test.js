import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as U from '../src/core/ui-b.js';

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// ── 접근성: 색각 이상 시뮬레이션 ──
test('shouldKeepGrayUnchangedUnderDeuteranopiaMatrix', () => {
  for (const g of [0, 64, 128, 200, 255]) assert.deepEqual(U.simulateCvd([g, g, g], 'deutan'), [g, g, g]);
});

test('shouldMakeRedAndGreenNearlyIdenticalUnderDeuteranopia', () => {
  const red = [0xd9, 0x4a, 0x3a], green = [0x4a, 0xa8, 0x3a];
  assert.ok(dist(red, green) > 150);
  assert.ok(dist(U.simulateCvd(red, 'deutan'), U.simulateCvd(green, 'deutan')) < 30);
});

test('shouldKeepBlueAndOrangeApartUnderDeuteranopia', () => {
  const blue = [0x00, 0x72, 0xb2], orange = [0xe6, 0x9f, 0x00];
  assert.ok(dist(U.simulateCvd(blue, 'deutan'), U.simulateCvd(orange, 'deutan')) > 200);
});

test('shouldMatchPublishedDeuteranopiaResultForPureRed', () => {
  // 순수 빨강(선형 1,0,0)은 행렬의 첫 열(0.367, 0.280, -0.012)이 된다 → sRGB로 되돌리면 (163, 144, 0)
  assert.deepEqual(U.simulateCvd([255, 0, 0], 'deutan'), [163, 144, 0]);
});

// ── 접근성: 키 재설정, 자막, 모션 편안함 ──
test('shouldTriggerActionFromRemappedKeyOnly', () => {
  const b = U.createBindings({ jump: 'Space' });
  assert.equal(b.actionFor('J'), null);
  b.remap('jump', 'J');
  assert.equal(b.actionFor('J'), 'jump');
  assert.equal(b.actionFor('Space'), null);
});

test('shouldShowSubtitleOnlyDuringCueTime', () => {
  const cues = [{ from: 10, to: 40, who: '촌장', text: '다리가 무너졌네' }];
  assert.equal(U.subtitleAt(cues, 5), null);
  assert.equal(U.subtitleAt(cues, 10).text, '다리가 무너졌네');
  assert.equal(U.subtitleAt(cues, 40), null);
});

test('shouldScaleShakeByMotionComfortSetting', () => {
  assert.equal(U.shakeAmplitude(12, 1), 12);
  assert.equal(U.shakeAmplitude(12, 0.25), 3);
  assert.equal(U.shakeAmplitude(12, 0), 0);
});

// ── 현지화 ──
const fakeMeasure = (s) => s.length * 6; // 글자당 6px로 가정한 측정 함수

test('shouldReportOverflowPixelsWhenLabelWiderThanFixedButton', () => {
  assert.equal(U.labelOverflow('Start', fakeMeasure, 60, 8), 0); // 30 + 16 = 46 ≤ 60
  assert.equal(U.labelOverflow('Spiel fortsetzen', fakeMeasure, 60, 8), 52); // 96 + 16 - 60
});

test('shouldGrowButtonsToFitLongestLabel', () => {
  assert.equal(U.fitButtonWidth(['Start', 'Spiel fortsetzen'], fakeMeasure, { pad: 8, minW: 60 }), 112);
  assert.equal(U.fitButtonWidth(['시작'], fakeMeasure, { pad: 8, minW: 60 }), 60);
});

test('shouldFormatDateInLocaleOrder', () => {
  const d = { y: 2026, m: 12, d: 6 };
  assert.equal(U.formatDate(d, 'ko'), '2026. 12. 6.');
  assert.equal(U.formatDate(d, 'en'), '12/6/2026');
  assert.equal(U.formatDate(d, 'de'), '6.12.2026');
});

// ── 안전 영역/오버스캔 ──
test('shouldInsetSafeAreaByPercentOnEachSide', () => {
  assert.deepEqual(U.safeRect(1920, 1080, 0.05), { x: 96, y: 54, w: 1728, h: 972 });
});

test('shouldReportVisibleFractionOfElementCrossingCrop', () => {
  const crop = U.safeRect(200, 100, 0.1); // x 20~180
  assert.equal(U.visibleFraction({ x: 10, y: 40, w: 20, h: 10 }, crop), 0.5);
  assert.equal(U.visibleFraction({ x: 40, y: 40, w: 20, h: 10 }, crop), 1);
  assert.equal(U.visibleFraction({ x: 0, y: 0, w: 10, h: 10 }, crop), 0);
});

// ── 원거리 가독성 ──
test('shouldComputeWcagContrastRatio', () => {
  assert.equal(U.contrastRatio([0, 0, 0], [255, 255, 255]), 21);
  assert.equal(U.contrastRatio([128, 128, 128], [128, 128, 128]), 1);
});

test('shouldShrinkTextVisualAngleWithDistance', () => {
  const tv = { heightM: 0.685, px: 1080 }; // 55인치 1080p
  const near = U.textArcmin(18, tv, 1), far = U.textArcmin(18, tv, 3);
  assert.ok(Math.abs(near - 39.3) < 0.2);
  assert.ok(Math.abs(far - near / 3) < 0.2);
});

test('shouldJudgeSmallLowContrastTextUnreadableAtSofaDistance', () => {
  const tv = { heightM: 0.685, px: 1080 };
  assert.equal(U.legibility({ px: 18, fg: [0x9a, 0xa1, 0xae], bg: [255, 255, 255] }, tv, 3).ok, false);
  assert.equal(U.legibility({ px: 44, fg: [255, 255, 255], bg: [0x1b, 0x1f, 0x27] }, tv, 3).ok, true);
});

// ── 포커스 상태/컨트롤러 탐색 ──
// 2열 메뉴: [0 이어하기][1 새 게임] / [2 설정][3 도감] / [4 나가기(넓음)]
const MENU = [
  { x: 0, y: 0, w: 80, h: 20 }, { x: 100, y: 0, w: 80, h: 20 },
  { x: 0, y: 30, w: 80, h: 20 }, { x: 100, y: 30, w: 80, h: 20 },
  { x: 0, y: 60, w: 180, h: 20 },
];

test('shouldMoveFocusToNearestButtonInPressedDirection', () => {
  assert.equal(U.spatialNext(MENU, 0, 'down'), 2);
  assert.equal(U.spatialNext(MENU, 2, 'right'), 3);
  assert.equal(U.spatialNext(MENU, 3, 'down'), 4);
  assert.equal(U.spatialNext(MENU, 4, 'up'), 2);
});

test('shouldKeepFocusWhenNoButtonInDirection', () => {
  assert.equal(U.spatialNext(MENU, 0, 'up'), 0);
  assert.equal(U.spatialNext(MENU, 1, 'right'), 1);
});

test('shouldStepThroughListOrderRegardlessOfDirection', () => {
  assert.equal(U.listNext(MENU.length, 0, 'down'), 1);
  assert.equal(U.listNext(MENU.length, 1, 'right'), 2);
  assert.equal(U.listNext(MENU.length, 4, 'down'), 4);
  assert.equal(U.listNext(MENU.length, 0, 'up'), 0);
});

// ── 상황별 안내 ──
const HINTS = { water: '수영: 점프 연타', ladder: '사다리: ↑ 길게' };

test('shouldShowSwimHintWhenFirstEnteringWater', () => {
  const h = U.createContextHints(HINTS, { duration: 60 });
  assert.equal(h.step('ground'), null);
  assert.equal(h.step('water'), '수영: 점프 연타');
  assert.equal(h.step('water'), '수영: 점프 연타');
});

test('shouldHideHintWhenLeavingContextOrAfterDuration', () => {
  const h = U.createContextHints(HINTS, { duration: 3 });
  h.step('water'); h.step('water'); h.step('water');
  assert.equal(h.step('water'), null);
  const h2 = U.createContextHints(HINTS, { duration: 60 });
  h2.step('water');
  assert.equal(h2.step('ground'), null);
});

test('shouldNotRepeatHintAlreadyShown', () => {
  const h = U.createContextHints(HINTS, { duration: 60 });
  h.step('water'); h.step('ground');
  assert.equal(h.step('water'), null);
  assert.equal(h.step('ladder'), '사다리: ↑ 길게');
});

// ── 길 찾기 ──
// 갈림길 A에서 위(B)는 막다른 길 두 개, 오른쪽(C)으로 가야 목표 T가 나온다
const MAZE = {
  S: { x: 0, y: 0, to: ['A'] },
  A: { x: 10, y: 0, to: ['S', 'B', 'C'] },
  B: { x: 10, y: -10, to: ['A', 'D'] },
  D: { x: 0, y: -10, to: ['B'] },
  C: { x: 20, y: 0, to: ['A', 'E', 'T'] },
  E: { x: 30, y: 0, to: ['C'] },
  T: { x: 20, y: -10, to: ['C'] },
};

test('shouldBacktrackFromDeadEndsWhenNoSigns', () => {
  assert.deepEqual(U.exploreRoute(MAZE, 'S', 'T', {}), ['S', 'A', 'B', 'D', 'B', 'A', 'C', 'E', 'C', 'T']);
});

test('shouldFollowSignsStraightToGoal', () => {
  assert.deepEqual(U.exploreRoute(MAZE, 'S', 'T', { A: 'C', C: 'T' }), ['S', 'A', 'C', 'T']);
});

test('shouldMeasureWalkedRouteLength', () => {
  assert.equal(U.routeLength(MAZE, ['S', 'A', 'C', 'T']), 30);
  assert.equal(U.deadEnds(MAZE, ['S', 'A', 'B', 'D', 'B', 'A', 'C', 'E', 'C', 'T'], 'T'), 2);
});

// ── 미니맵/나침반 ──
test('shouldComputeBearingClockwiseFromNorth', () => {
  assert.equal(U.bearing({ x: 0, y: 0 }, { x: 0, y: -10 }), 0);
  assert.equal(U.bearing({ x: 0, y: 0 }, { x: 10, y: 0 }), 90);
  assert.equal(U.bearing({ x: 0, y: 0 }, { x: -10, y: 0 }), 270);
});

test('shouldPlaceGoalAtCompassCenterWhenFacingIt', () => {
  assert.deepEqual(U.compassX(90, 90, 200, 180), { x: 100, clamped: false });
  assert.deepEqual(U.compassX(135, 90, 200, 180), { x: 150, clamped: false });
});

test('shouldClampGoalToCompassEdgeWhenOutsideView', () => {
  assert.deepEqual(U.compassX(270, 0, 200, 120), { x: 0, clamped: true });
  assert.deepEqual(U.compassX(170, 0, 200, 120), { x: 200, clamped: true });
});

test('shouldScaleWorldPointIntoMinimap', () => {
  const world = { w: 960, h: 540 }, rect = { x: 200, y: 100, w: 96, h: 54 };
  assert.deepEqual(U.worldToMinimap({ x: 480, y: 270 }, world, rect), { x: 248, y: 127 });
});

// ── 웨이포인트/마커 ──
const VIEW = { w: 320, h: 180 };

test('shouldPlaceMarkerOnTargetWhenOnScreen', () => {
  const m = U.projectMarker({ x: 500, y: 300 }, { x: 400, y: 250 }, VIEW, 12);
  assert.equal(m.onScreen, true);
  assert.deepEqual([m.x, m.y], [100, 50]);
});

test('shouldClampMarkerToScreenEdgeAlongDirectionWhenOffScreen', () => {
  // 카메라(왼쪽 위 0,0) 기준 화면 중심 (160,90). 목표가 오른쪽 멀리 같은 높이에 있다
  const m = U.projectMarker({ x: 1000, y: 90 }, { x: 0, y: 0 }, VIEW, 12);
  assert.equal(m.onScreen, false);
  assert.deepEqual([m.x, m.y], [308, 90]);
  assert.equal(m.angle, 0);
  // 오른쪽 아래 대각선: 아래 가장자리에 먼저 닿는다
  const d = U.projectMarker({ x: 160 + 400, y: 90 + 400 }, { x: 0, y: 0 }, VIEW, 12);
  assert.deepEqual([d.x, d.y], [238, 168]);
});

test('shouldConvertPixelDistanceToMeters', () => {
  assert.equal(U.metersLabel({ x: 0, y: 0 }, { x: 300, y: 400 }, 10), '50m');
});
