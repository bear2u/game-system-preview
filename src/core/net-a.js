// 반응성과 멀티플레이어 단위 net-a의 계산 로직. 시간 단위는 프레임(1프레임 = 1/60초).
// 데모(브라우저)와 테스트(node)가 함께 쓴다.

const lerp = (a, b, k) => a + (b - a) * k;

// 엔티티 보간: 시간순 스냅샷 사이에서 렌더 시각 t의 위치를 선형 보간한다.
export function interpolateAt(snaps, t) {
  for (let i = 0; i < snaps.length - 1; i++) {
    const a = snaps[i], b = snaps[i + 1];
    if (t >= a.t && t <= b.t) {
      const k = (t - a.t) / (b.t - a.t);
      return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) };
    }
  }
  if (!snaps.length) return null;
  const edge = t < snaps[0].t ? snaps[0] : snaps[snaps.length - 1];
  return { x: edge.x, y: edge.y };
}

// 패킷마다 지연(프레임)과 손실 여부를 미리 정해 둔다. 같은 rand 순서면 같은 네트워크가 나온다.
// 지연 = base + 0..jitter 사이 정수.
export function netSchedule(rand, count, { base = 0, jitter = 0, loss = 0 } = {}) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const delay = base + Math.floor(rand() * (jitter + 1));
    const lost = rand() < loss;
    out.push({ delay, lost });
  }
  return out;
}

// 미리 정한 일정대로 패킷을 나르는 링크. n번째로 보낸 패킷은 schedule[n]의 지연을 따른다.
export function createLink(schedule) {
  let n = 0;
  let order = 0;
  let flight = [];
  return {
    send(msg, now) {
      const p = schedule[n++ % schedule.length];
      if (!p.lost) flight.push({ msg, at: now + p.delay, order: order++ });
      return p;
    },
    receive(now) {
      const due = flight.filter((f) => f.at <= now).sort((a, b) => a.at - b.at || a.order - b.order);
      flight = flight.filter((f) => f.at > now);
      return due.map((f) => f.msg);
    },
    get inFlight() { return flight.map((f) => ({ ...f })); },
  };
}

// 외삽/데드레커닝: 마지막 스냅샷의 속도로 시각 t의 위치를 내다본다.
export function extrapolate(snap, t) {
  const dt = t - snap.t;
  return { x: snap.x + snap.vx * dt, y: snap.y + snap.vy * dt };
}

// 보정 오차를 화면 오프셋으로 들고 있다가 프레임마다 decay 배로 줄인다.
// correct(지금 보이는 위치, 새 정답 위치)를 부르면 그 순간 보이는 위치는 그대로다.
export function createErrorSmoother(decay) {
  let ex = 0, ey = 0;
  return {
    correct(shown, target) { ex = shown.x - target.x; ey = shown.y - target.y; },
    step() { ex *= decay; ey *= decay; },
    apply(p) { return { x: p.x + ex, y: p.y + ey }; },
    get error() { return Math.hypot(ex, ey); },
  };
}

// 서버 재조정 + 화면 보정: net.js의 예측 클라이언트를 감싼다.
// 정답 상태(client.state)는 서버 상태 + 미확인 입력 재적용으로 바로 바뀌고,
// 화면에 그리는 위치만 차이를 decay 배씩 줄여 가며 따라간다. decay 0이면 바로 맞춘다.
export function createSmoothedView(client, decay) {
  const sm = createErrorSmoother(decay);
  const pos = (st) => ({ x: st.x, y: st.y ?? 0 });
  return {
    client,
    input(inp) { client.input(inp); },
    receive(msg) {
      const before = sm.apply(pos(client.state));
      client.receive(msg);
      sm.correct(before, pos(client.state));
    },
    frame() { sm.step(); return sm.apply(pos(client.state)); },
  };
}

// 입력 보내기. redundant면 서버가 아직 확인하지 않은 입력을 모두(최대 max개) 함께 싣는다.
export function createInputSender({ redundant, max = 40 }) {
  let unacked = [];
  return {
    pack(inp) {
      unacked.push(inp);
      if (unacked.length > max) unacked.shift();
      return redundant ? unacked.map((i) => ({ ...i })) : [{ ...inp }];
    },
    ack(seq) { unacked = unacked.filter((i) => i.seq > seq); },
  };
}

// 권위 있는 서버의 입력 받기: 처음 보는 번호의 입력만 순서대로 한 번씩 적용한다.
// 이미 지나간 번호는 버린다(잃어버린 입력은 다시 오지 않으면 영영 빠진다).
export function createInputReceiver({ initial, apply }) {
  let state = { ...initial };
  let ack = 0;
  return {
    get state() { return state; },
    get ack() { return ack; },
    receive(packet) {
      for (const inp of [...packet].sort((a, b) => a.seq - b.seq)) {
        if (inp.seq <= ack) continue;
        state = apply(state, inp);
        ack = inp.seq;
      }
    },
  };
}

// 지연 보상용 서버 기록: 최근 len 프레임 동안의 위치를 남긴다.
export function createHistory(len) {
  let list = [];
  return {
    record(t, pos) {
      list.push({ t, x: pos.x, y: pos.y });
      list = list.filter((r) => r.t >= t - len);
    },
    at(t) { return interpolateAt(list, t); },
    get latest() { return list.at(-1); },
  };
}

// 총알 판정. rewind면 쏜 사람이 보던 시각(viewTime)으로 적 위치를 되감아 보고,
// 아니면 서버의 지금(now) 위치로 본다. 조준 x가 적 중심에서 halfW 안이면 명중.
export function judgeShot({ history, now, viewTime, rewind, aimX, halfW }) {
  const p = history.at(rewind ? viewTime : now);
  return { hit: Math.abs(p.x - aimX) <= halfW, x: p.x, y: p.y };
}

// 롤백 네트워크 코드 (2인). 상대 입력이 아직 안 왔으면 마지막으로 받은 입력이 계속된다고 예측해 진행하고,
// 늦게 온 실제 입력이 예측과 다르면 그 프레임 상태로 되돌아가 지금까지 다시 계산한다.
// 저장한 상태는 고치지 않고 새 객체로 바꿔 끼운다(step은 새 상태를 돌려줘야 한다).
export function createRollbackSession({ initial, step, idle }) {
  const states = [initial];
  const used = []; // 프레임마다 실제로 쓴 [내 입력, 상대 입력]
  const actual = []; // 받은 상대 입력
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const guess = (g) => {
    for (let i = g; i >= 0; i--) if (actual[i] !== undefined) return actual[i];
    return idle;
  };
  return {
    get frame() { return used.length; },
    get state() { return states.at(-1); },
    stateAt(f) { return states[f]; },
    isPredicted(f) { return actual[f] === undefined; },
    advance(local) {
      const f = used.length;
      used.push([local, guess(f)]);
      states.push(step(states[f], used[f]));
    },
    // 상대의 frame 입력이 도착함. 다시 계산한 프레임 수를 돌려준다.
    receiveRemote(frame, input) {
      actual[frame] = input;
      const now = used.length;
      if (frame >= now || same(used[frame][1], input)) return 0;
      for (let g = frame; g < now; g++) {
        used[g] = [used[g][0], guess(g)];
        states[g + 1] = step(states[g], used[g]);
      }
      return now - frame;
    },
  };
}

// 권위 있는 서버: 클라이언트가 보낸 위치를 그대로 믿지 않고, 한 프레임 최대 이동량(maxStep) 안으로 자른다.
export function applyMoveClaim(serverX, claimedX, { authoritative, maxStep }) {
  if (!authoritative) return { x: claimedX, rejected: false };
  const d = claimedX - serverX;
  if (Math.abs(d) <= maxStep) return { x: claimedX, rejected: false };
  return { x: serverX + Math.sign(d) * maxStep, rejected: true };
}

// "주웠다"는 요청은 서버가 아는 위치가 아이템 가까이일 때만 확정한다.
export function acceptPickup({ authoritative, serverX, itemX, range }) {
  return !authoritative || Math.abs(serverX - itemX) <= range;
}

// 틱 레이트: 서버는 60/tickRate 프레임마다 한 번씩 dt(프레임)만큼 세상을 계산한다.
export function createTickServer({ tickRate, initial, step }) {
  const every = Math.round(60 / tickRate);
  let state = initial;
  let ticks = 0;
  return {
    every,
    get state() { return state; },
    get ticks() { return ticks; },
    advance(frame) {
      if (frame % every !== 0) return false;
      state = step(state, every);
      ticks++;
      return true;
    },
  };
}

// 틱마다 화살 위치만 확인하는 판정(연속 충돌 검사 없음). 한 틱 이동량이 표적 폭보다 크면 지나칠 수 있다.
export function arrowStep(a, dt, target) {
  if (a.done) return a;
  const x = a.x + a.speed * dt;
  const hit = Math.abs(x - target.x) <= target.w / 2;
  return { ...a, x, hit, done: hit || x > 330 };
}

export function arrowHitsTarget({ tickRate, speed, x0, targetX, targetW, frames }) {
  const target = { x: targetX, w: targetW };
  const server = createTickServer({ tickRate, initial: { x: x0, speed, hit: false, done: false }, step: (a, dt) => arrowStep(a, dt, target) });
  for (let f = 1; f <= frames; f++) server.advance(f);
  return server.state.hit;
}

// 스냅샷 직렬화. 엔티티 { id(u16), x(i16), y(i16), hp(u8) }.
// 전체: [종류 0][개수 u16][엔티티마다 id x y hp] = 3 + 7n 바이트
// 델타: [종류 1][바뀐 개수 u16][기준 스냅샷 번호 u16][바뀐 엔티티마다 id, 마스크(1:x 2:y 4:hp), 바뀐 칸만]
// 기준(base)은 받는 쪽이 이미 가지고 있다고 확인(ack)해 준 스냅샷이어야 한다.
const FIELDS = [['x', 1, 2], ['y', 2, 2], ['hp', 4, 1]];

export function encodeSnapshot(entities, base = null, baseSeq = 0) {
  const out = [];
  const u8 = (v) => out.push(v & 255);
  const u16 = (v) => { u8(v >> 8); u8(v); };
  if (!base) {
    u8(0); u16(entities.length);
    for (const e of entities) { u16(e.id); u16(e.x); u16(e.y); u8(e.hp); }
    return Uint8Array.from(out);
  }
  const byId = new Map(base.map((e) => [e.id, e]));
  const changed = entities.map((e) => {
    const b = byId.get(e.id);
    const mask = FIELDS.reduce((m, [k, bit]) => (!b || b[k] !== e[k] ? m | bit : m), 0);
    return { e, mask };
  }).filter((c) => c.mask);
  u8(1); u16(changed.length); u16(baseSeq);
  for (const { e, mask } of changed) {
    u16(e.id); u8(mask);
    for (const [k, bit, size] of FIELDS) if (mask & bit) (size === 2 ? u16 : u8)(e[k]);
  }
  return Uint8Array.from(out);
}

// 델타가 어느 스냅샷을 기준으로 만들어졌는지 (전체 스냅샷이면 null)
export function snapshotBaseSeq(bytes) {
  return bytes[0] === 0 ? null : (bytes[3] << 8) | bytes[4];
}

export function decodeSnapshot(bytes, base = null) {
  let i = 0;
  const u8 = () => bytes[i++];
  const u16 = () => (u8() << 8) | u8();
  const i16 = () => { const v = u16(); return v >= 0x8000 ? v - 0x10000 : v; };
  const kind = u8();
  const n = u16();
  if (kind === 0) {
    const list = [];
    for (let k = 0; k < n; k++) list.push({ id: u16(), x: i16(), y: i16(), hp: u8() });
    return list;
  }
  u16();
  const list = base.map((e) => ({ ...e }));
  for (let k = 0; k < n; k++) {
    const id = u16(), mask = u8();
    let e = list.find((x) => x.id === id);
    if (!e) { e = { id, x: 0, y: 0, hp: 0 }; list.push(e); }
    for (const [key, bit, size] of FIELDS) if (mask & bit) e[key] = size === 2 ? i16() : u8();
  }
  return list;
}

// 관심 관리: 보는 사람에게서 radius 안(경계 포함)에 있는 엔티티만 고른다.
export function relevantTo(entities, viewer, radius) {
  return entities.filter((e) => Math.hypot(e.x - viewer.x, e.y - viewer.y) <= radius);
}

// 지터 버퍼: 첫 패킷이 도착한 시각을 기준으로 n번 패킷을 (기준 + n*interval + delay)에 꺼낸다.
// 그때 패킷이 없으면 끊김(ok: false)으로 보고 넘어가고, 그 뒤에 온 패킷은 늦었으니 버린다.
export function createJitterBuffer({ delay, interval }) {
  const held = new Map();
  let anchor = null;
  let next = null;
  let late = 0;
  return {
    get size() { return held.size; },
    get late() { return late; },
    push(packet, now) {
      if (anchor === null) { anchor = now - packet.seq * interval; next = packet.seq; }
      if (packet.seq < next) { late++; return; }
      held.set(packet.seq, packet);
    },
    playoutTime(seq) { return anchor + seq * interval + delay; },
    pop(now) {
      if (anchor === null || now < anchor + next * interval + delay) return null;
      const seq = next++;
      const p = held.get(seq);
      held.delete(seq);
      return p ? { ...p, ok: true } : { seq, ok: false };
    },
  };
}

// 시계 동기화 (NTP 방식). t0: 내가 보낸 시각(내 시계), t1: 서버가 받은 시각, t2: 서버가 답한 시각(서버 시계),
// t3: 내가 받은 시각(내 시계). offset을 내 시계에 더하면 서버 시각이 된다.
// 위아래 지연이 같다고 가정하므로, 비대칭인 만큼(차이의 절반) 오차가 남는다.
export function ntpSample(t0, t1, t2, t3) {
  return { offset: ((t1 - t0) + (t2 - t3)) / 2, rtt: (t3 - t0) - (t2 - t1) };
}

// 왕복이 가장 빨랐던 표본이 비대칭 오차가 가장 작을 가능성이 크다.
export function bestOffset(samples) {
  if (!samples.length) return 0;
  return samples.reduce((a, b) => (b.rtt < a.rtt ? b : a)).offset;
}
