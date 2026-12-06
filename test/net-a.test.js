import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../src/core/net-a.js';
import { createPredictedClient } from '../src/core/net.js';

test('shouldLerpBetweenSnapshotsAroundRenderTime', () => {
  const snaps = [{ t: 0, x: 0, y: 10 }, { t: 6, x: 60, y: 10 }];
  assert.deepEqual(N.interpolateAt(snaps, 3), { x: 30, y: 10 });
});

test('shouldHoldLatestSnapshotWhenRenderTimeIsPastBuffer', () => {
  const snaps = [{ t: 0, x: 0, y: 0 }, { t: 6, x: 60, y: 0 }];
  assert.deepEqual(N.interpolateAt(snaps, 9), { x: 60, y: 0 });
});

test('shouldDeliverPacketsAfterTheirOwnDelaySoTheyCanArriveOutOfOrder', () => {
  const link = N.createLink([{ delay: 5 }, { delay: 2 }]);
  link.send('A', 0);
  link.send('B', 1);
  assert.deepEqual([link.receive(2), link.receive(3), link.receive(4), link.receive(5)], [[], ['B'], [], ['A']]);
});

test('shouldNeverDeliverLostPackets', () => {
  const link = N.createLink([{ delay: 1, lost: true }, { delay: 1 }]);
  link.send('A', 0);
  link.send('B', 0);
  assert.deepEqual(link.receive(10), ['B']);
});

test('shouldBuildSameNetworkScheduleFromSameRandomSequence', () => {
  const seq = (seed) => { let s = seed; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); };
  const a = N.netSchedule(seq(7), 50, { base: 6, jitter: 8, loss: 0.2 });
  const b = N.netSchedule(seq(7), 50, { base: 6, jitter: 8, loss: 0.2 });
  assert.deepEqual(a, b);
  assert.ok(a.every((p) => p.delay >= 6 && p.delay <= 14));
  assert.ok(a.some((p) => p.lost) && a.some((p) => !p.lost));
});

test('shouldAlwaysHaveSnapshotsOnBothSidesOfRenderTimeWithInterpDemoDelay', async () => {
  const D = await import('../src/engine/draw.js');
  const { NET } = await import('../demos/net-interp.js');
  const link = N.createLink(N.netSchedule(D.rng(NET.seed), 80, { base: NET.base, jitter: NET.jitter }));
  const got = [];
  for (let f = 0; f < NET.frames; f++) {
    if (f % NET.interval === 0) link.send({ t: f }, f);
    got.push(...link.receive(f));
    const rt = f - NET.renderDelay;
    if (rt > 0) assert.ok(got.some((p) => p.t >= rt) && got.some((p) => p.t <= rt), `starved at ${f}`);
  }
});

test('shouldExtrapolateAlongLastKnownVelocity', () => {
  assert.deepEqual(N.extrapolate({ t: 10, x: 100, y: 50, vx: 2, vy: -1 }, 16), { x: 112, y: 44 });
});

test('shouldKeepShownPositionContinuousWhenCorrectionArrives', () => {
  const sm = N.createErrorSmoother(0.8);
  sm.correct({ x: 100, y: 50 }, { x: 80, y: 50 });
  assert.deepEqual(sm.apply({ x: 80, y: 50 }), { x: 100, y: 50 });
});

test('shouldShrinkCorrectionErrorEveryFrameUntilItVanishes', () => {
  const sm = N.createErrorSmoother(0.8);
  sm.correct({ x: 100, y: 0 }, { x: 80, y: 0 });
  sm.step();
  assert.equal(sm.apply({ x: 80, y: 0 }).x, 96);
  for (let i = 0; i < 30; i++) sm.step();
  assert.ok(Math.abs(sm.apply({ x: 80, y: 0 }).x - 80) < 0.1);
});

const walk = (st, i) => ({ x: st.x + i.dx });

test('shouldNotMoveDisplayWhenServerAgreesWithPrediction', () => {
  const v = N.createSmoothedView(createPredictedClient({ initial: { x: 0 }, apply: walk, predict: true }), 0.8);
  v.input({ seq: 1, dx: 2 }); v.input({ seq: 2, dx: 2 });
  v.receive({ ackSeq: 1, state: { x: 2 } });
  assert.equal(v.frame().x, 4);
});

test('shouldSpreadServerCorrectionOverFramesInsteadOfSnapping', () => {
  const v = N.createSmoothedView(createPredictedClient({ initial: { x: 0 }, apply: walk, predict: true }), 0.8);
  v.input({ seq: 1, dx: 2 }); v.input({ seq: 2, dx: 2 });
  v.receive({ ackSeq: 1, state: { x: -38 } }); // 서버에서만 일어난 넉백 -40
  assert.equal(v.client.state.x, -36); // 정답(서버+미확인 입력)은 바로 반영
  assert.equal(v.frame().x, 4 - 40 * 0.2); // 화면은 한 프레임에 오차의 20%만 따라간다
});

test('shouldSnapDisplayToCorrectedStateWhenSmoothingOff', () => {
  const v = N.createSmoothedView(createPredictedClient({ initial: { x: 0 }, apply: walk, predict: true }), 0);
  v.input({ seq: 1, dx: 2 }); v.input({ seq: 2, dx: 2 });
  v.receive({ ackSeq: 1, state: { x: -38 } });
  assert.equal(v.frame().x, -36);
});

const moveBy = (st, i) => ({ x: st.x + i.dx });

test('shouldApplyEachInputOnceEvenWhenItArrivesInSeveralPackets', () => {
  const sender = N.createInputSender({ redundant: true });
  const server = N.createInputReceiver({ initial: { x: 0 }, apply: moveBy });
  server.receive(sender.pack({ seq: 1, dx: 2 }));
  server.receive(sender.pack({ seq: 2, dx: 2 })); // 1, 2를 함께 실음
  assert.deepEqual([server.state.x, server.ack], [4, 2]);
});

test('shouldRecoverInputsOfLostPacketWhenLaterPacketCarriesThem', () => {
  const sender = N.createInputSender({ redundant: true });
  const server = N.createInputReceiver({ initial: { x: 0 }, apply: moveBy });
  sender.pack({ seq: 1, dx: 2 }); // 잃어버림
  sender.pack({ seq: 2, dx: 2 }); // 잃어버림
  server.receive(sender.pack({ seq: 3, dx: 2 }));
  assert.equal(server.state.x, 6);
});

test('shouldLoseInputsOfLostPacketWithoutRedundancy', () => {
  const sender = N.createInputSender({ redundant: false });
  const server = N.createInputReceiver({ initial: { x: 0 }, apply: moveBy });
  sender.pack({ seq: 1, dx: 2 });
  sender.pack({ seq: 2, dx: 2 });
  server.receive(sender.pack({ seq: 3, dx: 2 }));
  assert.deepEqual([server.state.x, server.ack], [2, 3]);
});

test('shouldStopResendingInputsTheServerAcknowledged', () => {
  const sender = N.createInputSender({ redundant: true });
  sender.pack({ seq: 1, dx: 2 });
  sender.pack({ seq: 2, dx: 2 });
  sender.ack(2);
  assert.deepEqual(sender.pack({ seq: 3, dx: 2 }).map((i) => i.seq), [3]);
});

// 서버 기록: 적이 프레임마다 5px씩 오른쪽으로 간다
const recorded = () => {
  const h = N.createHistory(60);
  for (let t = 0; t <= 40; t++) h.record(t, { x: t * 5, y: 0 });
  return h;
};

test('shouldJudgeShotAgainstPositionShooterSawWhenRewinding', () => {
  // 쏜 사람 화면은 12프레임 전 서버 위치를 보여 줬고(x=100), 총알은 6프레임 뒤 서버에 도착
  const shooterSaw = 20 * 5;
  const r = N.judgeShot({ history: recorded(), now: 38, viewTime: 20, rewind: true, aimX: shooterSaw, halfW: 12 });
  assert.deepEqual([r.hit, r.x], [true, shooterSaw]);
});

test('shouldMissWhenServerChecksOnlyCurrentPosition', () => {
  const r = N.judgeShot({ history: recorded(), now: 38, viewTime: 20, rewind: false, aimX: 100, halfW: 12 });
  assert.deepEqual([r.hit, r.x], [false, 190]);
});

test('shouldNotRewindFurtherThanStoredHistory', () => {
  const h = N.createHistory(10);
  for (let t = 0; t <= 40; t++) h.record(t, { x: t * 5, y: 0 });
  const r = N.judgeShot({ history: h, now: 40, viewTime: 5, rewind: true, aimX: 25, halfW: 12 });
  assert.equal(r.x, 150); // 가장 오래된 기록(30프레임)까지만 되감는다
});

// 롤백: 두 사람의 입력을 누적하는 단순한 게임
const sumStep = (st, [a, b]) => ({ a: st.a + a.v, b: st.b + b.v, t: st.t + 1 });
const localIn = (f) => ({ v: f % 3 });
const remoteIn = (f) => ({ v: f < 5 ? 1 : f < 12 ? 4 : 2 });

test('shouldEqualFullKnowledgeRunAfterLateRemoteInputsArrive', () => {
  const s = N.createRollbackSession({ initial: { a: 0, b: 0, t: 0 }, step: sumStep, idle: { v: 0 } });
  for (let f = 0; f < 20; f++) {
    s.advance(localIn(f));
    if (f - 6 >= 0) s.receiveRemote(f - 6, remoteIn(f - 6)); // 원격 입력은 6프레임 늦게 온다
  }
  for (let f = 14; f < 20; f++) s.receiveRemote(f, remoteIn(f));
  let ref = { a: 0, b: 0, t: 0 };
  for (let f = 0; f < 20; f++) ref = sumStep(ref, [localIn(f), remoteIn(f)]);
  assert.deepEqual(s.state, ref);
});

test('shouldResimulateFromMispredictedFrameToPresent', () => {
  const s = N.createRollbackSession({ initial: { a: 0, b: 0, t: 0 }, step: sumStep, idle: { v: 0 } });
  s.receiveRemote(0, { v: 1 });
  for (let f = 0; f < 10; f++) s.advance({ v: 0 });
  assert.equal(s.receiveRemote(1, { v: 1 }), 0); // 예측(같은 입력 반복)이 맞으면 되감지 않는다
  assert.equal(s.receiveRemote(4, { v: 9 }), 6); // 4프레임부터 지금(10)까지 6프레임 다시 계산
  assert.equal(s.state.b, 1 + 1 + 1 + 1 + 9 * 6);
});

test('shouldNotMutateStoredStatesWhenRollingBack', () => {
  const s = N.createRollbackSession({ initial: { a: 0, b: 0, t: 0 }, step: sumStep, idle: { v: 0 } });
  for (let f = 0; f < 5; f++) s.advance({ v: 1 });
  const kept = s.stateAt(2);
  const copy = { ...kept };
  s.receiveRemote(1, { v: 5 });
  assert.deepEqual(kept, copy);
});

test('shouldAcceptAnyClaimedPositionWhenClientIsTrusted', () => {
  assert.deepEqual(N.applyMoveClaim(100, 106, { authoritative: false, maxStep: 2 }), { x: 106, rejected: false });
});

test('shouldClampClaimedMoveToMaxStepWhenServerIsAuthoritative', () => {
  assert.deepEqual(N.applyMoveClaim(100, 94, { authoritative: true, maxStep: 2 }), { x: 98, rejected: true });
  assert.deepEqual(N.applyMoveClaim(100, 102, { authoritative: true, maxStep: 2 }), { x: 102, rejected: false });
});

test('shouldRejectPickupClaimWhenServerPositionIsOutOfRange', () => {
  assert.equal(N.acceptPickup({ authoritative: true, serverX: 200, itemX: 150, range: 14 }), false);
  assert.equal(N.acceptPickup({ authoritative: true, serverX: 160, itemX: 150, range: 14 }), true);
  assert.equal(N.acceptPickup({ authoritative: false, serverX: 200, itemX: 150, range: 14 }), true);
});

test('shouldRunTickRateTicksPerSecond', () => {
  const server = N.createTickServer({ tickRate: 10, initial: { n: 0 }, step: (st) => ({ n: st.n + 1 }) });
  for (let f = 0; f < 60; f++) server.advance(f);
  assert.equal(server.state.n, 10);
});

test('shouldTunnelThroughThinTargetWhenOneTickMovesFurtherThanItsWidth', () => {
  const hitAt = (tickRate) => N.arrowHitsTarget({ tickRate, speed: 9, x0: 40, targetX: 175, targetW: 14, frames: 60 });
  assert.equal(hitAt(10), false); // 한 틱에 54px씩 건너뛴다
  assert.equal(hitAt(60), true);
});

const world = () => [
  { id: 1, x: 10, y: 20, hp: 100 },
  { id: 2, x: -30, y: 40, hp: 80 },
  { id: 3, x: 300, y: 5, hp: 50 },
];

test('shouldRoundTripFullSnapshotThroughBytes', () => {
  const bytes = N.encodeSnapshot(world());
  assert.ok(bytes instanceof Uint8Array);
  assert.equal(bytes.length, 3 + 7 * 3);
  assert.deepEqual(N.decodeSnapshot(bytes), world());
});

test('shouldEncodeOnlyChangedFieldsAgainstBaseline', () => {
  const base = world();
  const cur = world();
  cur[0].x = 12; // x만 바뀜: id 2 + 마스크 1 + x 2
  cur[2].hp = 40; cur[2].y = 6; // y, hp: id 2 + 마스크 1 + y 2 + hp 1
  const bytes = N.encodeSnapshot(cur, base);
  assert.equal(bytes.length, 5 + 5 + 6);
  assert.deepEqual(N.decodeSnapshot(bytes, base), cur);
});

test('shouldSendOnlyHeaderWhenNothingChanged', () => {
  assert.equal(N.encodeSnapshot(world(), world()).length, 5);
});

test('shouldTellWhichAckedSnapshotDeltaIsBasedOn', () => {
  assert.equal(N.snapshotBaseSeq(N.encodeSnapshot(world(), world(), 17)), 17);
  assert.equal(N.snapshotBaseSeq(N.encodeSnapshot(world())), null);
});

test('shouldSendOnlyEntitiesWithinInterestRadius', () => {
  const ents = [{ id: 1, x: 10, y: 0 }, { id: 2, x: 50, y: 0 }, { id: 3, x: 30, y: 40 }, { id: 4, x: 200, y: 0 }];
  assert.deepEqual(N.relevantTo(ents, { x: 0, y: 0 }, 50).map((e) => e.id), [1, 2, 3]);
});

// 4프레임마다 보낸 패킷이 지연 [2, 6, 3, 9, 2]로 도착
const jitterRun = (delay) => {
  const jb = N.createJitterBuffer({ delay, interval: 4 });
  const delays = [2, 6, 3, 9, 2];
  const played = [];
  for (let f = 0; f < 50; f++) {
    delays.forEach((d, seq) => { if (seq * 4 + d === f) jb.push({ seq }, f); });
    const out = jb.pop(f);
    if (out && out.seq < delays.length) played.push([f, out.seq, out.ok]);
  }
  return played;
};

test('shouldPlayPacketsAtFixedIntervalWhenDelayCoversJitter', () => {
  assert.deepEqual(jitterRun(7), [[9, 0, true], [13, 1, true], [17, 2, true], [21, 3, true], [25, 4, true]]);
});

test('shouldReportGapWhenPacketIsNotThereAtItsPlayoutTime', () => {
  assert.deepEqual(jitterRun(0), [[2, 0, true], [6, 1, false], [10, 2, false], [14, 3, false], [18, 4, true]]);
});

test('shouldNeverGapWithJitterDemoDelayButGapWithoutBuffer', async () => {
  const D = await import('../src/engine/draw.js');
  const { NET } = await import('../demos/net-jitter.js');
  const gaps = (delay) => {
    const link = N.createLink(N.netSchedule(D.rng(NET.seed), 80, NET));
    const jb = N.createJitterBuffer({ delay, interval: NET.interval });
    const count = Math.ceil((NET.talk[1] - NET.talk[0]) / NET.interval);
    let seq = 0, n = 0;
    for (let f = 0; f < NET.frames; f++) {
      if (f >= NET.talk[0] && f < NET.talk[1] && (f - NET.talk[0]) % NET.interval === 0) link.send({ seq: seq++ }, f);
      for (const p of link.receive(f)) jb.push(p, f);
      const out = jb.pop(f);
      if (out && out.seq < count && !out.ok) n++;
    }
    return n;
  };
  assert.equal(gaps(NET.delay), 0);
  assert.ok(gaps(0) >= 5);
});

test('shouldComputeExactOffsetWhenPathIsSymmetric', () => {
  // 내 시계 = 서버 시계 + 750ms, 위아래 지연 각각 100ms, 서버 처리 10ms
  assert.deepEqual(N.ntpSample(1000, 350, 360, 1210), { offset: -750, rtt: 200 });
});

test('shouldPickOffsetOfFastestRoundTripSample', () => {
  const samples = [{ offset: -700, rtt: 300 }, { offset: -748, rtt: 120 }, { offset: -790, rtt: 260 }];
  assert.equal(N.bestOffset(samples), -748);
});
