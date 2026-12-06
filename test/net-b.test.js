import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../src/core/net-b.js';

// ---- 교착 상태 없음 ----
const RES = ['crate', 'gem'];
const runLocks = (agents, frames = 600) => {
  const sim = N.createLockSim({ resources: RES, agents });
  for (let f = 0; f < frames; f++) sim.step();
  return sim;
};

test('shouldDeadlockWhenTwoAgentsLockResourcesInOppositeOrder', () => {
  const sim = runLocks([
    { needs: ['crate', 'gem'] },
    { needs: ['gem', 'crate'] },
  ]);
  assert.equal(sim.deadlocked, true);
  assert.equal(sim.agents.filter((a) => a.done).length, 0);
});

test('shouldNeverDeadlockForAnyStartOffsetWhenLocksFollowOneGlobalOrder', () => {
  const order = ['crate', 'gem'];
  // 시작 시각과 가져오는 속도를 바꿔 가능한 엇갈림을 모두 돌려 본다
  for (let delay = 0; delay <= 120; delay++) {
    for (const [who, reachA, reachB] of [[0, 20, 20], [1, 20, 20], [0, 5, 40], [1, 40, 5]]) {
      const agents = [
        { needs: N.inGlobalOrder(['crate', 'gem'], order), start: who === 0 ? delay : 0, reach: reachA },
        { needs: N.inGlobalOrder(['gem', 'crate'], order), start: who === 1 ? delay : 0, reach: reachB },
      ];
      const sim = N.createLockSim({ resources: RES, agents });
      for (let f = 0; f < 800; f++) { sim.step(); assert.equal(sim.deadlocked, false, `delay ${delay}`); }
      assert.ok(sim.agents.every((a) => a.done), `delay ${delay}`);
    }
  }
});

// ---- 활성 교착 상태 ----
const runPortal = (backoff, frames = 600) => {
  const sim = N.createPortalSim({ agents: [{ dist: 60 }, { dist: 60 }], backoff });
  for (let f = 0; f < frames; f++) sim.step();
  return sim;
};

test('shouldKeepRetryingWithoutAnyoneEnteringWhenBothBackOffForSameTime', () => {
  const sim = runPortal(() => 20);
  assert.ok(sim.agents.every((a) => a.retries >= 5));
  assert.equal(sim.agents.filter((a) => a.done).length, 0);
});

test('shouldLetBothEnterWhenBackoffTimeIsRandomized', async () => {
  const { rng } = await import('../src/engine/draw.js');
  for (const seed of [1, 2, 3, 4, 5]) {
    const rand = rng(seed);
    const sim = runPortal(() => 4 + Math.floor(rand() * 30));
    assert.ok(sim.agents.every((a) => a.done), `seed ${seed}`);
  }
});

// ---- 기아 상태 ----
test('shouldPickHighestPriorityRequestWhenAgingOff', () => {
  const queue = [{ prio: 1, at: 0 }, { prio: 3, at: 50 }];
  assert.equal(N.pickNext(queue, 100, { aging: 0 }), 1);
});

test('shouldPickLongWaitingLowPriorityRequestWhenAgingRaisesItsScore', () => {
  const queue = [{ prio: 1, at: 0 }, { prio: 3, at: 50 }];
  // 점수: 1 + 100/40 = 3.5 < 3 + 50/40 = 4.25 → 아직 높은 쪽. 높은 쪽이 갓 왔으면 1 + 200/40 = 6 > 3.25 → 낮은 쪽.
  assert.equal(N.pickNext(queue, 100, { aging: 40 }), 1);
  assert.equal(N.pickNext([{ prio: 1, at: 0 }, { prio: 3, at: 190 }], 200, { aging: 40 }), 0);
});

const guildStream = (until) => Array.from({ length: Math.floor(until / 25) }, (_, k) => ({ who: 'guild', prio: 3, at: k * 25 }));
const runSmithy = (aging) => {
  const arrivals = [...guildStream(600), { who: 'villager', prio: 1, at: 5 }];
  const sim = N.createServiceSim({ arrivals, service: 30, aging });
  for (let f = 0; f < 600; f++) sim.step();
  return sim;
};

test('shouldNeverServeLowPriorityRequestWhileHigherOnesKeepArrivingWithoutAging', () => {
  const sim = runSmithy(0);
  assert.ok(sim.served.filter((r) => r.who === 'guild').length >= 15);
  assert.equal(sim.served.some((r) => r.who === 'villager'), false);
});

test('shouldServeLowPriorityRequestEventuallyWhenAgingIsOn', () => {
  const sim = runSmithy(40);
  const v = sim.served.find((r) => r.who === 'villager');
  assert.ok(v && v.startedAt - v.at < 200, JSON.stringify(v));
});

// ---- 경쟁 상태 ----
const BAG = ['포션', '활', null, null, null];
const pair = (dA, dB) => [{ who: 'A', item: '검', sent: 0, arrive: dA }, { who: 'B', item: '방패', sent: 0, arrive: dB }];

test('shouldLoseFirstItemWhenTwoReadThenWriteRequestsOverlap', () => {
  const r = N.runInventory({ slots: BAG, requests: pair(6, 9), ordered: false, work: 12 });
  assert.deepEqual(r.slots, ['포션', '활', '방패', null, null]);
  assert.equal(r.events.filter((e) => e.overwrote).length, 1);
});

test('shouldEndDifferentlyDependingOnArrivalTimingWithoutOrdering', () => {
  const run = (a, b) => N.runInventory({ slots: BAG, requests: pair(a, b), ordered: false, work: 12 }).slots.join(',');
  assert.deepEqual([run(6, 9), run(6, 24), run(10, 5)], ['포션,활,방패,,', '포션,활,검,방패,', '포션,활,검,,']);
});

test('shouldGiveSameSlotsWhateverArrivalOrderWhenAppliedInSendOrder', () => {
  for (const [a, b] of [[6, 9], [6, 24], [10, 5], [25, 1], [70, 2]]) {
    const r = N.runInventory({ slots: BAG, requests: pair(a, b), ordered: true, hold: 30 });
    assert.deepEqual(r.slots, ['포션', '활', '검', '방패', null]);
    assert.equal(r.events.some((e) => e.overwrote), false);
    // 도착하기 전에 적용하지 않는다
    assert.ok(r.events.every((e) => e.t >= (e.who === 'A' ? a : b)));
  }
});

// ---- 최종 일관성 ----
const UPD = [{ value: 120, ver: 1, origin: 0 }, { value: 150, ver: 2, origin: 1 }, { value: 180, ver: 3, origin: 2 }];
const permutations = (xs) => xs.length <= 1 ? [xs] : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]));

test('shouldEndWithLatestValueWhateverDeliveryOrderWithLastWriterWins', () => {
  for (const order of permutations(UPD)) {
    const end = order.reduce((cur, u) => N.lwwMerge(cur, u), { value: 100, ver: 0, origin: -1 });
    assert.equal(end.value, 180);
  }
});

const RANK = { count: 3, initial: 100, writes: [{ at: 15, origin: 0, value: 120 }, { at: 45, origin: 1, value: 150 }, { at: 75, origin: 2, value: 180 }],
  delays: [[0, 20, 95], [80, 0, 25], [30, 45, 0]] };

test('shouldStayDifferentForeverWhenReplicasOverwriteInArrivalOrder', () => {
  const sim = N.createReplicaSim({ ...RANK, merge: N.overwrite });
  for (let f = 0; f < 400; f++) sim.step();
  assert.deepEqual(sim.replicas.map((r) => r.value), [150, 180, 120]);
});

test('shouldAllAgreeOnLatestValueSoonAfterWritesStopWithLastWriterWins', () => {
  const sim = N.createReplicaSim({ ...RANK, merge: N.lwwMerge });
  let agreedAt = null;
  for (let f = 0; f < 400; f++) { sim.step(); if (sim.agreed && agreedAt === null && f >= 75) agreedAt = f; }
  assert.deepEqual(sim.replicas.map((r) => r.value), [180, 180, 180]);
  assert.equal(agreedAt, 120);
});

// ---- 대역폭 예산 ----
const outbox = () => [
  { id: 'inv', kind: 'inv', prio: 1, bytes: 600, at: 0 },
  { id: 'chat', kind: 'chat', prio: 2, bytes: 30, at: 0 },
  { id: 'pos', kind: 'pos', prio: 3, bytes: 48, at: 1 },
];

test('shouldSendPositionsFirstAndNeverExceedBudgetInOneTick', () => {
  const { sent } = N.allocate(outbox(), 80);
  assert.equal(sent[0].id, 'pos');
  assert.ok(sent.reduce((n, p) => n + p.bytes, 0) <= 80);
});

test('shouldGiveLeftoverBudgetToLowerPriorityAndFinishBigMessageOverLaterTicks', () => {
  let q = outbox();
  const ticks = [];
  for (let t = 0; t < 40 && q.length; t++) {
    if (t > 0) q.push({ id: `pos${t}`, kind: 'pos', prio: 3, bytes: 48, at: t });
    const r = N.allocate(q, 80);
    ticks.push(r.sent);
    q = r.queue;
  }
  // 매 틱 위치는 다 나가고, 채팅은 첫 틱 남은 32바이트 중 30바이트로 나간다
  assert.ok(ticks.every((s) => s.some((p) => p.kind === 'pos' && p.last)));
  assert.ok(ticks[0].some((p) => p.id === 'chat' && p.last));
  // 인벤토리 600바이트는 첫 틱 2바이트 + 이후 32바이트씩 → 20틱째에 끝난다
  const invDone = ticks.findIndex((s) => s.some((p) => p.id === 'inv' && p.last));
  assert.equal(invDone, 19);
});

test('shouldDelayPositionUpdatesBehindBacklogWhenSenderIgnoresBudget', () => {
  const pipe = N.createPipe(80);
  pipe.push({ id: 'inv', bytes: 600 });
  pipe.push({ id: 'pos', bytes: 48 });
  let at = null;
  for (let t = 0; t < 20 && at === null; t++) if (pipe.tick().some((m) => m.id === 'pos')) at = t;
  assert.equal(at, 8); // (600 + 48) / 80 = 8.1 → 9번째 틱
});

// ---- 치트 저항성 ----
const WEAPONS = { bow: { damage: 10, cooldown: 30 } };

test('shouldApplyClaimedDamageWhenServerTrustsClient', () => {
  const r = N.validateHit({ weapon: 'bow', damage: 999 }, { authoritative: false, weapons: WEAPONS, lastShot: -Infinity, now: 5 });
  assert.deepEqual(r, { accepted: true, damage: 999 });
});

test('shouldRecomputeDamageFromWeaponTableWhenServerIsAuthoritative', () => {
  const r = N.validateHit({ weapon: 'bow', damage: 999 }, { authoritative: true, weapons: WEAPONS, lastShot: -Infinity, now: 5 });
  assert.equal(r.accepted, true);
  assert.equal(r.damage, 10);
  assert.equal(r.recomputed, true);
});

test('shouldRejectShotFiredBeforeWeaponCooldownEnds', () => {
  const r = N.validateHit({ weapon: 'bow', damage: 10 }, { authoritative: true, weapons: WEAPONS, lastShot: 100, now: 106 });
  assert.equal(r.accepted, false);
  assert.equal(r.damage, 0);
});

// ---- 시스템 정확성 (개념) ----
const twoStep = (who) => [{ who, op: 'check' }, { who, op: 'take' }];

test('shouldListSixOrdersForTwoRequestsOfTwoStepsEach', () => {
  const all = N.interleavings(twoStep('A'), twoStep('B'));
  assert.equal(all.length, 6);
  assert.equal(new Set(all.map((o) => o.map((s) => s.who + s.op).join())).size, 6);
});

test('shouldBreakOneGemRuleInFourOfSixOrdersWhenCheckAndTakeAreSeparateSteps', () => {
  const res = N.interleavings(twoStep('A'), twoStep('B')).map((o) => N.runChest(o, 1));
  assert.equal(res.filter((r) => !r.ok).length, 4);
  assert.ok(res.filter((r) => !r.ok).every((r) => r.given === 2));
});

test('shouldKeepOneGemRuleInEveryOrderWhenCheckAndTakeIsOneStep', () => {
  const res = N.interleavings([{ who: 'A', op: 'checkTake' }], [{ who: 'B', op: 'checkTake' }]).map((o) => N.runChest(o, 1));
  assert.equal(res.length, 2);
  assert.ok(res.every((r) => r.ok && r.given === 1));
});

// ---- 활성성 (개념) ----
const VAULT = [{ who: 'A', at: 12, hold: 30, crashAt: 36 }, { who: 'B', at: 24, hold: 30 }, { who: 'C', at: 48, hold: 30 }];

test('shouldLeaveWaitersUnansweredForeverWhenHolderVanishesWithoutLease', () => {
  const r = N.runLockQueue({ requests: VAULT, lease: Infinity, until: 2000 });
  assert.equal(r.find((x) => x.who === 'A').grantedAt, 12);
  assert.equal(r.find((x) => x.who === 'B').grantedAt, null);
  assert.equal(r.find((x) => x.who === 'C').grantedAt, null);
});

test('shouldAnswerEveryRequestEventuallyWhenLockLeaseExpires', () => {
  const r = N.runLockQueue({ requests: VAULT, lease: 60, until: 2000 });
  const by = Object.fromEntries(r.map((x) => [x.who, x]));
  assert.equal(by.A.expiredAt, 35 + 60); // 끊기기 직전(35) 마지막 연장부터 60프레임
  assert.equal(by.B.grantedAt, 95);
  assert.equal(by.C.grantedAt, by.B.doneAt);
  assert.ok(r.every((x) => x.grantedAt !== null));
});

// ---- 선형화 가능성 (개념) ----
// 경매 최고가 하나(처음 300). A가 500을 쓰는 동안 C가 읽고, A가 끝난 뒤 B가 읽는다.
const bidHistory = (bRead) => [
  { who: 'A', kind: 'w', value: 500, start: 20, end: 60 },
  { who: 'C', kind: 'r', value: 300, start: 30, end: 50 },
  { who: 'B', kind: 'r', value: bRead, start: 80, end: 110 },
];

test('shouldRejectStaleReadThatStartedAfterWriteFinishedEvenThoughIgnoringTimeExplainsIt', () => {
  assert.equal(N.linearize(bidHistory(300), 300), null);
  assert.notEqual(N.linearize(bidHistory(300), 300, { realTime: false }), null);
});

test('shouldLinearizeWhenReadAfterFinishedWriteSeesNewValueAndOverlappingReadSeesOld', () => {
  const order = N.linearize(bidHistory(500), 300);
  assert.deepEqual(order.map((i) => bidHistory(500)[i].who), ['C', 'A', 'B']);
});

// ---- 직렬화 가능성 (개념) ----
const BANK = { vault: 100, A: 0, B: 0 };
const W = (tx, who, amt) => [
  { tx, kind: 'read', key: 'vault' },
  { tx, kind: 'write', key: 'vault', amt },
  { tx, kind: 'give', key: who, amt },
];
const T1 = W('T1', 'A', 30), T2 = W('T2', 'B', 50);

test('shouldMatchNoSerialOrderWhenBothWithdrawalsReadVaultBeforeEitherWrites', () => {
  const schedule = [T1[0], T2[0], T1[1], T2[1], T1[2], T2[2]];
  assert.deepEqual(N.runSchedule(schedule, BANK), { vault: 50, A: 30, B: 50 });
  assert.equal(N.serialMatch(schedule, [T1, T2], BANK), null);
});

test('shouldMatchSerialOrderWhenSecondWithdrawalReadsVaultAfterFirstWritesEvenIfStepsInterleave', () => {
  const schedule = [T1[0], T1[1], T2[0], T1[2], T2[1], T2[2]];
  assert.deepEqual(N.runSchedule(schedule, BANK), { vault: 20, A: 30, B: 50 });
  assert.deepEqual(N.serialMatch(schedule, [T1, T2], BANK), ['T1', 'T2']);
});

// ---- 입력부터 광자까지 지연 (개념) ----
const CHAIN = [{ name: '입력 장치', ms: 8 }, { name: '게임 계산', ms: 33 }, { name: '네트워크', ms: 40 }, { name: '화면', ms: 50 }];

test('shouldSumAllStagesAndNameSlowestStageOfInputToPhotonChain', () => {
  assert.deepEqual(N.photonLatency(CHAIN), { total: 131, slowest: '화면' });
});

test('shouldTellWhichStageSignalIsInAtGivenTime', () => {
  assert.deepEqual([-1, 0, 7.9, 8, 40, 41, 130, 131].map((t) => N.stageAt(CHAIN, t)), [-1, 0, 0, 1, 1, 2, 3, 4]);
});
