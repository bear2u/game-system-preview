// 반응성과 멀티플레이어 단위 net-b의 계산 로직. 시간 단위는 프레임(1프레임 = 1/60초).
// 데모(브라우저)와 테스트(node)가 함께 쓴다.

// ---- 교착 상태 없음 ----
// 캐릭터마다 필요한 자원(needs)을 적힌 순서대로 하나씩 잡는다. 비어 있으면 잡고(가져오는 데 reach 프레임),
// 누가 들고 있으면 기다린다. 다 잡으면 work 프레임 일하고 모두 놓는다.
export function createLockSim({ resources, agents, reach = 20, work = 30 }) {
  const holder = Object.fromEntries(resources.map((k) => [k, null]));
  const list = agents.map((a, i) => ({
    id: i, needs: [...a.needs], start: a.start || 0, reach: a.reach ?? reach,
    idx: 0, held: [], busy: 0, waitingFor: null, wait: 0, worked: 0, done: false, doneAt: null,
  }));
  let frame = 0;
  // 기다리는 사람 → 그 자원을 든 사람 화살표를 따라가다 처음으로 돌아오면 순환 대기(교착)다.
  const cycle = () => list.some((a) => {
    const seen = new Set();
    let cur = a;
    while (cur && cur.waitingFor) {
      if (seen.has(cur.id)) return true;
      seen.add(cur.id);
      const h = holder[cur.waitingFor];
      cur = h === null ? null : list[h];
    }
    return false;
  });
  return {
    get agents() { return list; },
    get holder() { return holder; },
    get frame() { return frame; },
    get deadlocked() { return cycle(); },
    step() {
      for (const a of list) {
        if (a.done || frame < a.start) continue;
        if (a.busy > 0) { a.busy--; continue; }
        if (a.idx >= a.needs.length) {
          if (++a.worked >= work) {
            for (const r of a.held) holder[r] = null;
            a.held = []; a.done = true; a.doneAt = frame;
          }
          continue;
        }
        const r = a.needs[a.idx];
        if (holder[r] === null) { holder[r] = a.id; a.held.push(r); a.idx++; a.waitingFor = null; a.busy = a.reach; }
        else { a.waitingFor = r; a.wait++; }
      }
      frame++;
    },
  };
}

// 모두가 같은 전역 순서(order)로 자원을 잡게 needs를 다시 줄 세운다. 그러면 순환 대기가 생길 수 없다.
export const inGlobalOrder = (needs, order) => [...needs].sort((a, b) => order.indexOf(a) - order.indexOf(b));

// ---- 활성 교착 상태 ----
// 1인용 포털에 두 캐릭터가 다가간다. 같은 프레임에 둘이 닿으면 서로 양보해 retreat px 물러나고,
// backoff(재시도 횟수, id) 프레임 쉬었다가 다시 다가간다. 혼자 닿으면 들어가서 pass 프레임 뒤 끝난다.
export function createPortalSim({ agents, backoff, speed = 2, retreat = 30, pass = 30 }) {
  const list = agents.map((a, i) => ({ id: i, dist: a.dist, phase: 'walk', t: 0, retries: 0, done: false, doneAt: null }));
  let busy = 0;
  let frame = 0;
  let bumps = 0;
  return {
    get agents() { return list; },
    get frame() { return frame; },
    get bumps() { return bumps; },
    step() {
      if (busy > 0) busy--;
      const arrived = [];
      for (const a of list) {
        if (a.phase === 'walk') {
          a.dist = Math.max(0, a.dist - speed);
          if (a.dist === 0) arrived.push(a);
        } else if (a.phase === 'wait') arrived.push(a);
        else if (a.phase === 'back') {
          a.dist = Math.min(retreat, a.dist + speed);
          if (a.dist === retreat) { a.phase = 'pause'; a.t = backoff(a.retries, a.id); }
        } else if (a.phase === 'pause') {
          if (--a.t <= 0) a.phase = 'walk';
        } else if (a.phase === 'enter') {
          if (--a.t <= 0) { a.phase = 'done'; a.done = true; a.doneAt = frame; }
        }
      }
      const fresh = arrived.filter((a) => a.phase === 'walk');
      if (busy > 0) {
        for (const a of arrived) a.phase = 'wait';
      } else if (fresh.length >= 2) {
        // 동시에 닿음: 둘 다 정중하게 물러난다
        bumps++;
        for (const a of fresh) { a.retries++; a.phase = 'back'; }
      } else if (arrived.length) {
        const a = arrived.find((x) => x.phase === 'wait') || fresh[0];
        a.phase = 'enter'; a.t = pass; busy = pass;
        for (const o of arrived) if (o !== a) o.phase = 'wait';
      }
      frame++;
    },
  };
}

// ---- 기아 상태 ----
// 대기열에서 다음에 처리할 요청의 번호. 점수 = 우선순위 + 기다린 프레임 / aging (aging 0이면 나이 무시).
// 점수가 같으면 먼저 온 요청.
export function effectivePriority(req, now, { aging = 0 } = {}) {
  return req.prio + (aging > 0 ? (now - req.at) / aging : 0);
}
export function pickNext(queue, now, opts = {}) {
  let best = -1;
  for (let i = 0; i < queue.length; i++) {
    if (best < 0) { best = i; continue; }
    const a = effectivePriority(queue[i], now, opts), b = effectivePriority(queue[best], now, opts);
    if (a > b || (a === b && queue[i].at < queue[best].at)) best = i;
  }
  return best;
}

// 일꾼 하나가 요청을 하나씩 service 프레임 동안 처리한다. arrivals: [{ who, prio, at }]
export function createServiceSim({ arrivals, service, aging = 0 }) {
  const pending = arrivals.map((a, i) => ({ ...a, id: i })).sort((a, b) => a.at - b.at);
  const queue = [];
  const served = [];
  let current = null;
  let frame = 0;
  return {
    get queue() { return queue; },
    get current() { return current; },
    get served() { return served; },
    get frame() { return frame; },
    step() {
      while (pending.length && pending[0].at <= frame) queue.push(pending.shift());
      if (current && frame - current.startedAt >= service) { current.doneAt = frame; served.push(current); current = null; }
      if (!current && queue.length) {
        current = queue.splice(pickNext(queue, frame, { aging }), 1)[0];
        current.startedAt = frame;
      }
      frame++;
    },
  };
}

// ---- 경쟁 상태 ----
// 공유 인벤토리에 "첫 빈 칸에 넣기" 요청 두 개. requests: [{ who, item, sent, arrive }]
// ordered=false: 도착하자마자 빈 칸을 읽고, work 프레임 뒤에 그 칸에 쓴다(읽기와 쓰기 사이가 벌어짐).
// ordered=true : (보낸 시각, who) 순서로 하나씩 읽고 바로 쓴다. 보낸 뒤 hold가 지나고 도착한 뒤에 적용한다.
const firstEmpty = (slots) => slots.indexOf(null);
export function runInventory({ slots: initial, requests, ordered, work = 12, hold = 30 }) {
  const slots = [...initial];
  const events = [];
  const jobs = [];
  if (ordered) {
    // 보낸 순서대로, 보낸 뒤 hold가 지났고 실제로 도착했으며 앞 요청이 끝난 뒤에 적용한다
    let prev = -Infinity;
    [...requests].sort((a, b) => a.sent - b.sent || (a.who < b.who ? -1 : 1))
      .forEach((r, k) => { prev = Math.max(prev, r.arrive, r.sent + hold); jobs.push({ t: prev, k, r, kind: 'apply' }); });
  } else {
    requests.forEach((r, k) => {
      jobs.push({ t: r.arrive, k, r, kind: 'read' });
      jobs.push({ t: r.arrive + work, k, r, kind: 'write' });
    });
  }
  jobs.sort((a, b) => a.t - b.t || (a.kind === 'write' ? -1 : 1) || a.k - b.k);
  const seen = {};
  for (const j of jobs) {
    if (j.kind === 'read') {
      seen[j.k] = firstEmpty(slots);
      events.push({ t: j.t, who: j.r.who, kind: 'read', slot: seen[j.k] });
    } else {
      const slot = j.kind === 'apply' ? firstEmpty(slots) : seen[j.k];
      const overwrote = slots[slot] !== null ? slots[slot] : null;
      slots[slot] = j.r.item;
      events.push({ t: j.t, who: j.r.who, kind: 'write', slot, item: j.r.item, overwrote });
    }
  }
  return { slots, events };
}

// ---- 최종 일관성 ----
// 마지막 쓰기 우선(LWW): 버전이 더 높으면(같으면 origin이 큰 쪽) 바꾼다. 받는 순서와 상관없이 결과가 같다.
const newer = (a, b) => a.ver > b.ver || (a.ver === b.ver && a.origin > b.origin);
export const lwwMerge = (cur, upd) => (newer(upd, cur) ? upd : cur);
// 받은 순서대로 덮어쓴다(병합 규칙 없음)
export const overwrite = (cur, upd) => upd;

// 복제 서버 여러 대. 쓰기는 한 서버(origin)에 먼저 들어가고, 다른 서버에는 delays[origin][to] 프레임 뒤 도착한다.
// writes: [{ at, origin, value }] → 버전은 쓰기 순서대로 1, 2, 3...
export function createReplicaSim({ count, initial, writes, delays, merge }) {
  const replicas = Array.from({ length: count }, () => ({ value: initial, ver: 0, origin: -1 }));
  const flights = [];
  writes.forEach((w, k) => {
    const upd = { value: w.value, ver: k + 1, origin: w.origin };
    for (let to = 0; to < count; to++) flights.push({ upd, from: w.origin, to, sent: w.at, at: w.at + (to === w.origin ? 0 : delays[k][to]) });
  });
  let frame = 0;
  return {
    get replicas() { return replicas; },
    get flights() { return flights; },
    get frame() { return frame; },
    get agreed() { return replicas.every((r) => r.value === replicas[0].value); },
    step() {
      for (const f of flights) if (f.at === frame) replicas[f.to] = merge(replicas[f.to], f.upd);
      frame++;
    },
  };
}

// ---- 대역폭 예산 ----
// 이번 틱에 보낼 몫을 정한다. 우선순위 높은 것부터(같으면 오래된 것부터) 예산 안에서 담고,
// 남은 예산이 메시지보다 작으면 큰 메시지를 그만큼 잘라 보내고 나머지는 다음 틱으로 남긴다.
export function allocate(queue, budget) {
  const order = [...queue].sort((a, b) => b.prio - a.prio || a.at - b.at);
  const sent = [];
  const rest = [];
  let left = budget;
  for (const m of order) {
    const n = Math.min(m.bytes, left);
    if (n > 0) { sent.push({ ...m, bytes: n, last: n === m.bytes }); left -= n; }
    if (n < m.bytes) rest.push({ ...m, bytes: m.bytes - n });
  }
  return { sent, queue: rest };
}

// 회선: 한 틱에 capacity 바이트만 먼저 넣은 순서대로 흘려보낸다. 다 흘러간 메시지만 도착한다.
export function createPipe(capacity) {
  const line = [];
  return {
    push(m) { line.push({ ...m, left: m.bytes }); },
    get backlog() { return line.reduce((n, m) => n + m.left, 0); },
    tick() {
      let cap = capacity;
      const out = [];
      while (line.length && cap > 0) {
        const m = line[0];
        const n = Math.min(cap, m.left);
        m.left -= n; cap -= n;
        if (m.left === 0) out.push(line.shift());
      }
      return out;
    },
  };
}

// ---- 치트 저항성 ----
// 클라이언트가 보낸 "명중, 피해 n" 주장을 서버가 처리한다.
// authoritative=false: 주장한 피해를 그대로 쓴다.
// authoritative=true : 무기 표의 피해로 다시 계산하고, 무기 재사용 대기시간보다 빨리 쏜 발은 거부한다.
export function validateHit(claim, { authoritative, weapons, lastShot, now }) {
  if (!authoritative) return { accepted: true, damage: claim.damage };
  const w = weapons[claim.weapon];
  if (now - lastShot < w.cooldown) return { accepted: false, damage: 0, reason: 'cooldown' };
  return { accepted: true, damage: w.damage, recomputed: claim.damage !== w.damage };
}

// ---- 시스템 정확성 (개념) ----
// 두 요청의 단계 순서는 지키면서 섞을 수 있는 모든 순서
export function interleavings(a, b) {
  if (!a.length) return [b];
  if (!b.length) return [a];
  return [
    ...interleavings(a.slice(1), b).map((o) => [a[0], ...o]),
    ...interleavings(a, b.slice(1)).map((o) => [b[0], ...o]),
  ];
}

// 보물 상자 실행. check: 보석이 있는지 보고 기억한다. take: 본 대로 "있었으면" 꺼낸다.
// checkTake: 보고 꺼내기를 한 번에. 결과: 받은 보석 수(given)와 상자에 남은 수(left).
export function runChest(steps, gems = 1) {
  let left = gems;
  const saw = {};
  const got = {};
  for (const s of steps) {
    if (s.op === 'check') saw[s.who] = left > 0;
    else if (s.op === 'take' && saw[s.who]) { left--; got[s.who] = (got[s.who] || 0) + 1; }
    else if (s.op === 'checkTake' && left > 0) { left--; got[s.who] = (got[s.who] || 0) + 1; }
  }
  const given = Object.values(got).reduce((n, x) => n + x, 0);
  return { given, left, got, ok: given <= gems };
}

// ---- 활성성 (개념) ----
// 잠금 하나를 먼저 온 순서로 빌려준다. 잡은 사람은 살아 있는 동안 매 프레임 임대(lease)를 연장하고
// hold 프레임 쓰고 놓는다. crashAt에 연결이 끊기면 연장도 해제도 못 한다 → 임대가 끝나야 풀린다.
export function runLockQueue({ requests, lease, until }) {
  const reqs = requests.map((r) => ({ ...r, grantedAt: null, doneAt: null, expiredAt: null }));
  const waiting = [];
  let holder = null;
  let expires = Infinity;
  for (let f = 0; f <= until; f++) {
    for (const r of reqs) if (r.at === f) waiting.push(r);
    if (holder) {
      const alive = holder.crashAt === undefined || f < holder.crashAt;
      if (alive && f - holder.grantedAt >= holder.hold) { holder.doneAt = f; holder = null; }
      else if (alive) expires = f + lease;
      else if (f >= expires) { holder.expiredAt = f; holder = null; }
    }
    if (!holder && waiting.length) { holder = waiting.shift(); holder.grantedAt = f; expires = f + lease; }
  }
  return reqs;
}

// ---- 선형화 가능성 (개념) ----
// 값 하나(레지스터)에 대한 기록을 한 줄 순서로 세운다. ops: [{ who, kind: 'w'|'r', value, start, end }]
// 조건 1: 읽기는 바로 앞 쓰기의 값(없으면 처음 값)을 돌려줘야 한다.
// 조건 2(realTime): 먼저 끝난 연산은 나중에 시작한 연산보다 앞에 와야 한다.
// 설명되는 순서가 있으면 그 순서(ops 번호 배열), 없으면 null.
export function linearize(ops, initial, { realTime = true } = {}) {
  const n = ops.length;
  const used = new Array(n).fill(false);
  const order = [];
  const go = (value) => {
    if (order.length === n) return true;
    for (let i = 0; i < n; i++) {
      if (used[i]) continue;
      // 아직 안 놓인 연산 중 i가 시작하기 전에 끝난 것이 있으면 i는 아직 올 수 없다
      if (realTime && ops.some((o, j) => !used[j] && j !== i && o.end < ops[i].start)) continue;
      const o = ops[i];
      if (o.kind === 'r' && o.value !== value) continue;
      used[i] = true; order.push(i);
      if (go(o.kind === 'w' ? o.value : value)) return true;
      used[i] = false; order.pop();
    }
    return false;
  };
  return go(initial) ? [...order] : null;
}

// ---- 직렬화 가능성 (개념) ----
// 출금 트랜잭션 단계: read(금고를 읽어 기억) → write(기억한 값 - amt를 금고에 씀) → give(주머니에 amt 더함)
export function runSchedule(steps, init) {
  const st = { ...init };
  const seen = {};
  for (const s of steps) {
    if (s.kind === 'read') seen[s.tx] = st[s.key];
    else if (s.kind === 'write') st[s.key] = seen[s.tx] - s.amt;
    else if (s.kind === 'give') st[s.key] += s.amt;
  }
  return st;
}
const perms = (xs) => (xs.length <= 1 ? [xs] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])));
// 트랜잭션을 하나씩 차례로 돌린 모든 결과
export const serialOutcomes = (txs, init) => perms(txs).map((o) => ({ order: o.map((t) => t[0].tx), state: runSchedule(o.flat(), init) }));
// 동시에 섞어 돌린 결과와 같은 한 줄 순서(트랜잭션 이름 배열). 없으면 null.
export function serialMatch(schedule, txs, init) {
  const got = JSON.stringify(runSchedule(schedule, init));
  const hit = serialOutcomes(txs, init).find((o) => JSON.stringify(o.state) === got);
  return hit ? hit.order : null;
}

// ---- 입력부터 광자까지 지연 (개념) ----
// 버튼부터 화면 빛까지 구간들의 합과 가장 오래 걸린 구간
export function photonLatency(stages) {
  const total = stages.reduce((n, s) => n + s.ms, 0);
  const slowest = stages.reduce((a, b) => (b.ms > a.ms ? b : a)).name;
  return { total, slowest };
}
// 누른 뒤 t ms에 신호가 지나는 구간 번호. 누르기 전은 -1, 다 지나면 stages.length(화면에 보임).
export function stageAt(stages, t) {
  if (t < 0) return -1;
  let acc = 0;
  for (let i = 0; i < stages.length; i++) { acc += stages[i].ms; if (t < acc) return i; }
  return stages.length;
}
