import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/core/audio.js';
import { rng } from '../src/engine/draw.js';

const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

// 도플러: f' = f·c/(c − v_r), v_r = 음원 속도의 듣는 사람 쪽 성분(다가오면 +)
test('shouldRaisePitchWhenSourceApproachesListener', () => {
  const f = A.dopplerFreq(440, { x: -100, y: 0 }, { x: 60, y: 0 }, { x: 0, y: 0 }, 343);
  assert.ok(near(f, 440 * 343 / (343 - 60)), `f'=${f}`);
});

test('shouldKeepPitchAtClosestPointAndLowerItWhenReceding', () => {
  // 옆을 지나는 순간(속도가 시선에 수직)은 원래 음, 지나간 뒤에는 낮아진다
  const atClosest = A.dopplerFreq(440, { x: 0, y: -30 }, { x: 60, y: 0 }, { x: 0, y: 0 }, 343);
  const away = A.dopplerFreq(440, { x: 100, y: 0 }, { x: 60, y: 0 }, { x: 0, y: 0 }, 343);
  assert.ok(near(atClosest, 440));
  assert.ok(near(away, 440 * 343 / (343 + 60)), `f'=${away}`);
});

// 파형은 위상을 누적해 그린다: 주파수가 바뀌어도 이어지고, 높은 구간일수록 마루가 촘촘하다
test('shouldPackMoreCyclesWhereFrequencyIsHigherWhenAccumulatingPhase', () => {
  const freqs = [...Array(100).fill(2), ...Array(100).fill(4)];
  const ys = A.waveFromFreqs(freqs, 0.01);
  assert.equal(ys.length, 200);
  const crossings = (a) => a.slice(1).filter((v, i) => a[i] < 0 && v >= 0).length;
  assert.equal(crossings(ys.slice(0, 100)), 2);
  assert.equal(crossings(ys.slice(100)), 4);
  for (let i = 1; i < 200; i++) assert.ok(Math.abs(ys[i] - ys[i - 1]) < 0.3, `끊김 ${i}`);
});

// 공간 오디오: 방위각 0°=앞, +90°=오른쪽, 180°=뒤. 구형 머리(반지름 8.75cm) 도달 시간차 (r/c)(θ+sinθ)
test('shouldDelayFarEarByAboutPointSixFiveMsWhenSourceAtSide', () => {
  assert.ok(near(A.itdSeconds(0), 0));
  assert.ok(near(A.itdSeconds(90), (0.0875 / 343) * (Math.PI / 2 + 1)), `${A.itdSeconds(90)}`);
  assert.ok(A.itdSeconds(90) > 0.00064 && A.itdSeconds(90) < 0.00067);
  assert.ok(near(A.itdSeconds(-90), -A.itdSeconds(90)));
  assert.ok(near(A.itdSeconds(150), A.itdSeconds(30)), '뒤쪽 각도는 옆 각도로 접는다');
});

test('shouldMatchFrontAndBackWithPanButCutHighBandBehindWithHrtf', () => {
  const p30 = A.spatialize(30, 'pan'), p150 = A.spatialize(150, 'pan');
  assert.deepEqual(p30, p150, '단순 패닝은 앞 30°와 뒤 150°가 같다');
  assert.equal(p30.itd, 0);
  assert.ok(p30.R > p30.L);
  const h30 = A.spatialize(30, 'hrtf'), h150 = A.spatialize(150, 'hrtf');
  assert.ok(near(h30.L, h150.L) && near(h30.R, h150.R), '좌우 음량차는 같다');
  assert.ok(h30.itd > 0 && near(h30.itd, h150.itd));
  assert.ok(near(h30.highDb, 0, 1e-9), `앞: ${h30.highDb}`);
  assert.ok(h150.highDb < -5, `뒤 고음: ${h150.highDb}dB`);
  const h90 = A.spatialize(90, 'hrtf');
  assert.ok(h90.R === 1 && h90.L < 0.25, `옆: L=${h90.L}`);
});

// 오클루전/옵스트럭션: 위에서 본 방. 왼쪽 벽 가운데에 문틈(y 56~72)이 있다.
const ROOM = [
  { x: 190, y: 30, w: 4, h: 26 }, { x: 190, y: 72, w: 4, h: 26 }, // 왼쪽 벽 (문틈 위·아래)
  { x: 190, y: 30, w: 100, h: 4 }, { x: 190, y: 94, w: 100, h: 4 }, { x: 286, y: 30, w: 4, h: 68 },
];
const DOOR = { x: 190, y: 56, w: 4, h: 16 };
const RADIO = { x: 250, y: 64 };

test('shouldPassFullSpectrumWhenLineOfSightIsClear', () => {
  const r = A.occlude(RADIO, { x: 120, y: 64 }, ROOM, [DOOR], false);
  assert.equal(r.state, 'clear');
  assert.equal(r.gain, 1);
  assert.ok(A.lowpassGain(8000, r.cutoff) > 0.95);
});

test('shouldMuffleSlightlyWhenDirectPathBlockedButDoorwayOpen', () => {
  const r = A.occlude(RADIO, { x: 120, y: 36 }, ROOM, [DOOR], false);
  assert.equal(r.state, 'obstruction');
  assert.ok(r.gain < 1 && r.gain >= 0.4, `gain ${r.gain}`);
  assert.ok(A.lowpassGain(8000, r.cutoff) < 0.2, '고음은 깎이고');
  assert.ok(A.lowpassGain(250, r.cutoff) > 0.95, '저음은 남는다');
});

test('shouldMuffleHeavilyButStillLeakWhenDoorClosed', () => {
  const ob = A.occlude(RADIO, { x: 120, y: 36 }, ROOM, [DOOR], false);
  const oc = A.occlude(RADIO, { x: 120, y: 36 }, ROOM, [DOOR], true);
  assert.equal(oc.state, 'occlusion');
  assert.ok(oc.gain > 0 && oc.gain < ob.gain / 2, `gain ${oc.gain}`);
  assert.ok(oc.cutoff < ob.cutoff);
  assert.ok(A.lowpassGain(1000, oc.cutoff) < 0.3);
});

// 리버브: 사빈 식 RT60 = 0.161·V/(S·α), 임펄스 응답 포락선은 RT60에서 −60dB
test('shouldLengthenReverbTimeWhenRoomIsLargerOrHarder', () => {
  const room = A.sabineRT60({ w: 4, d: 3, h: 3 }, 0.3);
  assert.ok(near(room, (0.161 * 36) / (66 * 0.3)), `방 ${room}`);
  const hall = A.sabineRT60({ w: 30, d: 20, h: 12 }, 0.15);
  const hardHall = A.sabineRT60({ w: 30, d: 20, h: 12 }, 0.05);
  assert.ok(hall > room * 5, `홀 ${hall}`);
  assert.ok(near(hardHall, hall * 3), '흡음률이 1/3이면 잔향이 3배');
});

test('shouldDecayImpulseResponseBySixtyDbAtReverbTime', () => {
  assert.ok(near(A.irEnvelope(0, 2), 1));
  assert.ok(near(A.irEnvelope(2, 2), 0.001));
  assert.ok(near(A.irEnvelope(1, 2), Math.sqrt(0.001)));
});

// 사운드 우선순위/보이스 제한: 동시 재생 칸이 max개. 꽉 찼을 때의 규칙만 다르다.
const snd = (id, priority, volume, dur = 30) => ({ id, name: id, priority, volume, dur });
const fill = (m, n, now = 0) => { for (let i = 0; i < n; i++) A.requestVoice(m, snd(`발소리${i}`, 20, 0.3 + i * 0.01), now); };

test('shouldRejectNewSoundWhenAllVoicesBusyInFirstComeMode', () => {
  const m = A.createMixer(4, 'first-come');
  fill(m, 4);
  const r = A.requestVoice(m, snd('경고음', 90, 0.9), 1);
  assert.equal(r.result, 'rejected');
  assert.equal(m.voices.length, 4);
  assert.ok(!m.voices.some((v) => v.id === '경고음'));
});

test('shouldStealLowestPriorityQuietestVoiceWhenFullInPriorityMode', () => {
  const m = A.createMixer(4, 'priority');
  A.requestVoice(m, snd('총소리', 40, 0.8), 0);
  A.requestVoice(m, snd('파편A', 10, 0.2), 0);
  A.requestVoice(m, snd('파편B', 10, 0.1), 0);
  A.requestVoice(m, snd('폭발', 60, 1.0), 0);
  const r = A.requestVoice(m, snd('경고음', 90, 0.9), 1);
  assert.equal(r.result, 'stole');
  assert.equal(r.victim.id, '파편B', '같은 우선순위면 더 작은 소리를 자른다');
  assert.deepEqual(m.voices.map((v) => v.id).sort(), ['경고음', '총소리', '파편A', '폭발'].sort());
  const weak = A.requestVoice(m, snd('발소리', 5, 0.5), 2);
  assert.equal(weak.result, 'rejected', '가장 약한 소리보다 약하면 버린다');
  assert.equal(m.stats.stolen, 1);
});

test('shouldReturnVoiceToPoolWhenSoundEnds', () => {
  const m = A.createMixer(2, 'first-come');
  A.requestVoice(m, snd('짧은', 20, 0.5, 10), 0);
  A.requestVoice(m, snd('긴', 20, 0.5, 50), 0);
  A.tickMixer(m, 9);
  assert.equal(m.voices.length, 2);
  A.tickMixer(m, 10);
  assert.deepEqual(m.voices.map((v) => v.id), ['긴']);
  assert.equal(A.requestVoice(m, snd('새', 20, 0.5), 10).result, 'played');
});

// API 수준: 전투 장면에서 소리 요청이 32칸을 넘칠 때 경고음·대사가 끝까지 남는가
test('shouldKeepAlarmAndDialogueToEndWhenBattleOverflows32VoicesWithPriority', () => {
  const reqs = A.battleRequests(rng(42));
  const pr = A.runMixer(reqs, 32, 'priority');
  const fc = A.runMixer(reqs, 32, 'first-come');
  assert.ok(pr.peakDemand > 32, `동시 요청 ${pr.peakDemand}`);
  for (const id of ['경고음', '대사']) {
    assert.equal(pr.outcome[id], 'played-to-end', `우선순위: ${id} ${pr.outcome[id]}`);
    assert.equal(fc.outcome[id], 'rejected', `선착순: ${id} ${fc.outcome[id]}`);
  }
  assert.ok(pr.history.every((h) => h.voices.length <= 32) && fc.history.every((h) => h.voices.length <= 32));
});

// 무작위 변형: 같은 발소리를 재생할 때마다 피치(반음)와 음량(dB)을 범위 안에서 흩는다
test('shouldPlayIdenticalStepsWhenVariationRangeIsZero', () => {
  const rand = rng(5);
  const steps = Array.from({ length: 10 }, () => A.varyPlayback(rand, { semis: 0, db: 0 }));
  for (const s of steps) { assert.equal(s.pitch, 1); assert.equal(s.gainDb, 0); }
});

test('shouldScatterPitchAndVolumeWithinRangeWhenVariationOn', () => {
  const rand = rng(5);
  const steps = Array.from({ length: 10 }, () => A.varyPlayback(rand, { semis: 2, db: 3 }));
  for (const s of steps) {
    assert.ok(s.pitch >= 2 ** (-2 / 12) && s.pitch <= 2 ** (2 / 12), `pitch ${s.pitch}`);
    assert.ok(Math.abs(s.gainDb) <= 3);
    assert.ok(near(s.pitch, 2 ** (s.semis / 12)));
  }
  assert.equal(new Set(steps.map((s) => s.pitch.toFixed(3))).size, 10, '10번 모두 다르게');
  const spread = Math.max(...steps.map((s) => s.semis)) - Math.min(...steps.map((s) => s.semis));
  assert.ok(spread > 2, `피치 퍼짐 ${spread}반음`);
});

// 오디오 LOD: 거리로 단계를 나눈다. 가까움=온전(공간화+리버브), 중간=단순(모노), 멀리=칸마다 하나로 묶음, 아주 멀리=끔
const LOD = { near: 30, mid: 70, far: 120, cell: 40 };
test('shouldCullSourcesBeyondFarDistance', () => {
  const srcs = [{ x: 10, y: 0 }, { x: 50, y: 0 }, { x: 100, y: 0 }, { x: 130, y: 0 }, { x: 0, y: 200 }];
  const r = A.audioLod(srcs, { x: 0, y: 0 }, LOD);
  assert.deepEqual(r.tiers, ['full', 'simple', 'cluster', 'culled', 'culled']);
  assert.equal(r.counts.culled, 2);
});

test('shouldMergeMidRangeSourcesIntoOneVoicePerCellAndCutCost', () => {
  // 멀리 있는 같은 칸(40px) 음원 3개는 1보이스, 다른 칸 1개는 따로 1보이스
  const srcs = [{ x: 5, y: 0 }, { x: 81, y: 0 }, { x: 85, y: 5 }, { x: 90, y: 10 }, { x: 0, y: 100 }];
  const r = A.audioLod(srcs, { x: 0, y: 0 }, LOD);
  assert.equal(r.counts.cluster, 4);
  assert.equal(r.clusters.length, 2);
  assert.deepEqual(r.clusters.map((c) => c.n).sort(), [1, 3]);
  assert.equal(r.voices, 1 + 2, '온전 1 + 묶음 2');
  assert.equal(r.cost, 3 * 1 + 1 * 2);
  const all = A.audioLod(srcs, { x: 0, y: 0 }, { ...LOD, off: true });
  assert.equal(all.voices, 5);
  assert.equal(all.cost, 15, 'LOD 없으면 모두 온전(3)');
});

// 앰비언스 배경: 계속 깔리는 바닥(바람) + 무작위 간격의 한 번 소리(새)
test('shouldSpaceOneShotCallsIrregularlyWithinMinMaxInterval', () => {
  const ts = A.oneShotTimes(rng(8), { min: 20, max: 70, until: 400 });
  assert.ok(ts.length >= 6, `${ts.length}번`);
  const gaps = ts.slice(1).map((t, i) => t - ts[i]);
  for (const g of gaps) assert.ok(g >= 20 && g <= 70, `간격 ${g}`);
  assert.ok(new Set(gaps).size > gaps.length / 2, '간격이 일정하지 않다');
  assert.ok(ts.every((t) => t < 400));
});

test('shouldNeverFallSilentWithAmbienceBedButGoSilentBetweenStepsWithout', () => {
  const steps = { kind: 'shots', times: [10, 50, 90, 130, 170], peak: 0.6, decay: 4 };
  const bed = { kind: 'bed', base: 0.25, depth: 0.08, period: 120 };
  const frames = Array.from({ length: 200 }, (_, t) => t);
  const dry = frames.map((t) => A.mixLevel(t, [steps]));
  const amb = frames.map((t) => A.mixLevel(t, [bed, steps]));
  assert.ok(A.silenceFraction(dry, 0.05) > 0.5, `무음 ${A.silenceFraction(dry, 0.05)}`);
  assert.equal(A.silenceFraction(amb, 0.05), 0);
  assert.ok(Math.max(...amb) <= 1);
  assert.ok(near(A.mixLevel(10, [steps]), 0.6), '발소리 순간 최고값');
});

// 적응형 음악: 전투 강도(0~1)에 따라 악기 층(스템)을 켠다
test('shouldEnableMoreStemsAsCombatIntensityRises', () => {
  const on = (x) => A.stemTargets(x).filter(Boolean).length;
  assert.deepEqual(A.stemTargets(0.1), [true, false, false, false], '탐색: 패드만');
  assert.equal(on(0.4), 2);
  assert.equal(on(0.6), 3);
  assert.equal(on(0.9), 4);
  for (let x = 0; x < 1; x += 0.05) assert.ok(on(x + 0.05) >= on(x));
});

test('shouldSwitchStemsOnlyAtBarBoundaryThenFadeIn', () => {
  const m = A.createMusic();
  const opt = { bar: 30, fade: 10 };
  for (let f = 0; f < 31; f++) A.stepMusic(m, 0.1, f, opt);
  for (let f = 31; f < 60; f++) A.stepMusic(m, 0.9, f, opt); // 마디 중간에 전투 시작
  assert.deepEqual(m.gains, [1, 0, 0, 0], '다음 마디 전에는 그대로');
  A.stepMusic(m, 0.9, 60, opt);
  assert.ok(m.gains[3] > 0 && m.gains[3] < 1, `마디 경계에서 페이드 시작 ${m.gains[3]}`);
  for (let f = 61; f < 70; f++) A.stepMusic(m, 0.9, f, opt);
  assert.deepEqual(m.gains, [1, 1, 1, 1], '페이드 10프레임 뒤 4층 모두');
});
