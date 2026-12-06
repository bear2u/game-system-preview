// 3단계 작업 단위 net-c (반응성과 멀티플레이어 3/3): 결정론, 고정 시간 단계, 원점 재설정, 테스트 기법들

// ---- 고정 시간 단계 ----
// 점프하는 몸: x는 오른쪽, h는 바닥에서 위로 잰 높이(px). 단위는 px, 초.
export function createJumper({ vx, vy, g }) {
  return { x: 0, h: 0, vx, vy, g, apex: 0, landedX: null, blocked: false };
}

// 반암시적 오일러 한 걸음.
// wall = { x0, x1, top }: 발이 벽 윗면보다 낮은 채로 벽에 들어가면 막힌다.
export function stepJumper(b, dt, { wall } = {}) {
  if (b.landedX !== null) return b;
  b.vy += b.g * dt;
  let nx = b.x + b.vx * dt;
  b.h += b.vy * dt;
  if (wall && !b.blocked && b.x <= wall.x0 && nx > wall.x0 && b.h < wall.top) {
    nx = wall.x0;
    b.vx = 0;
    b.blocked = true;
  }
  b.x = nx;
  if (b.h <= 0 && b.vy < 0) { b.h = 0; b.landedX = b.x; }
  b.apex = Math.max(b.apex, b.h);
  return b;
}

// 흘러간 시간을 모아 두었다가 정해진 간격으로만 계산한다.
export function createFixedStepper(stepDt) {
  let acc = 0;
  return {
    advance(elapsed, fn) {
      acc += elapsed;
      let n = 0;
      while (acc >= stepDt - 1e-9) { fn(stepDt); acc -= stepDt; n++; }
      return n;
    },
    get alpha() { return acc / stepDt; },
  };
}

// ---- 결정론 ----
// 공격마다 rand()로 치명타(30%)를 굴린다. rand가 같은 수열이면 결과도 같다.
export function createFight({ hp, rand }) {
  return { hp, rand, log: [] };
}

export function attack(fight) {
  const crit = fight.rand() < 0.3;
  const dmg = crit ? 20 : 10;
  fight.hp = Math.max(0, fight.hp - dmg);
  fight.log.push({ dmg, crit, hp: fight.hp, hash: fightHash(fight) });
  return fight.log.at(-1);
}

// 상태 해시(FNV-1a): 체력과 지금까지의 피해 기록을 한 숫자로 줄인다.
export function fightHash(fight) {
  let h = 0x811c9dc5;
  const feed = (n) => { h ^= n & 0xff; h = Math.imul(h, 0x01000193) >>> 0; };
  feed(fight.hp);
  for (const e of fight.log) feed(e.dmg);
  return h;
}

// 두 실행 기록에서 처음으로 상태 해시가 달라진 칸. 끝까지 같으면 null.
export function firstDesync(a, b) {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i].hash !== b[i].hash) return i;
  return a.length === b.length ? null : n;
}

// ---- 대형 월드 좌표/원점 재설정 ----
export const f32 = Math.fround;

// 플레이어 근처 물체의 위치를 Float32로 계산한 뒤, 플레이어(카메라) 기준 오프셋을 돌려준다.
// origin은 원점 위치(배정밀도로 따로 보관). 0이면 원점 재설정이 없는 것이다.
export function f32Offset(playerWorld, offset, origin = 0) {
  const base = f32(playerWorld - origin);
  const p = f32(base + offset);
  return f32(p - base);
}

// 플레이어가 원점에서 threshold보다 멀어지면 원점을 플레이어 위치로 옮긴다.
export function rebaseOrigin(origin, playerWorld, threshold) {
  return Math.abs(playerWorld - origin) > threshold ? playerWorld : origin;
}

// ---- 부동소수점 결정론 ----
// 같은 식 a + b + c를 기기 A는 (a+b)+c, 기기 B는 a+(b+c)로 묶어 계산한다(컴파일러·SIMD가 순서를 바꾸는 상황).
export function sum3(a, b, c, order) {
  return order === 'A' ? (a + b) + c : a + (b + c);
}

// 못(peg)이 박힌 상자 안에서 튀는 공. world = { pegs, box, g }
// world.one이 있으면 고정소수점 세계: 모든 값이 1/one px 단위 정수다.
export function createBall(world, x, y, vx, vy) {
  const k = world.one;
  return k ? { x: Math.round(x * k), y: Math.round(y * k), vx: Math.round(vx * k), vy: Math.round(vy * k) } : { x, y, vx, vy };
}

// 같은 세계를 정수(고정소수점)로 바꾼다
export function toFixedWorld(world, one) {
  const i = (v) => Math.round(v * one);
  return {
    one,
    g: 2 * Math.round((world.g * one) / 2), // g/2도 정수가 되게
    box: { x0: i(world.box.x0), x1: i(world.box.x1), y0: i(world.box.y0), y1: i(world.box.y1) },
    pegs: world.pegs.map((p) => ({ x: i(p.x), y: i(p.y), r: i(p.r) })),
  };
}

// 한 걸음: y = y + vy + g/2 (묶는 순서는 order), 벽과 못에서 반사
export function stepBall(b, world, order) {
  const { pegs, box, g } = world;
  b.x = b.x + b.vx;
  b.y = sum3(b.y, b.vy, g / 2, order);
  b.vy += g;
  if (b.x < box.x0) { b.x = 2 * box.x0 - b.x; b.vx = -b.vx; }
  if (b.x > box.x1) { b.x = 2 * box.x1 - b.x; b.vx = -b.vx; }
  if (b.y < box.y0) { b.y = 2 * box.y0 - b.y; b.vy = -b.vy; }
  if (b.y > box.y1) { b.y = 2 * box.y1 - b.y; b.vy = -b.vy; }
  for (const p of pegs) {
    if (world.one) { bounceFixed(b, p); continue; }
    const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy);
    if (d >= p.r || d === 0) continue;
    const nx = dx / d, ny = dy / d, dot = b.vx * nx + b.vy * ny;
    if (dot < 0) { b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny; }
    b.x = p.x + nx * p.r; b.y = p.y + ny * p.r;
  }
  return b;
}

// 정수만으로 못에서 반사한다 (나눗셈은 0 쪽으로 버림, 제곱근은 내림 정수)
function bounceFixed(b, p) {
  const dx = b.x - p.x, dy = b.y - p.y, len2 = dx * dx + dy * dy;
  if (len2 >= p.r * p.r || len2 === 0) return;
  const d = Math.floor(Math.sqrt(len2));
  const dot = b.vx * dx + b.vy * dy;
  if (dot < 0) { b.vx -= Math.trunc((2 * dot * dx) / len2); b.vy -= Math.trunc((2 * dot * dy) / len2); }
  b.x = p.x + Math.trunc((dx * p.r) / d); b.y = p.y + Math.trunc((dy * p.r) / d);
}

// ---- 멱등성 ----
// 구매 요청을 처리하는 서버. idempotent면 같은 key의 요청은 처음 결과를 그대로 돌려준다.
export function createShop({ gold, price, idempotent }) {
  return { gold, price, idempotent, items: 0, done: new Map(), charges: 0 };
}

export function handlePurchase(shop, req) {
  if (shop.idempotent && shop.done.has(req.key)) return { ...shop.done.get(req.key), replayed: true };
  shop.gold -= shop.price;
  shop.items++;
  shop.charges++;
  const res = { gold: shop.gold, items: shop.items, replayed: false };
  if (shop.idempotent) shop.done.set(req.key, res);
  return res;
}

// ---- 원자성 ----
// 여러 단계를 차례로 적용한다. 한 단계가 던지면 거기서 멈춘다.
// atomic이면 사본(초안)에 적용하고, 모두 성공했을 때만 원본에 반영한다.
export function runSteps(state, steps, { atomic }) {
  const target = atomic ? structuredClone(state) : state;
  let failedAt = null, error = null;
  for (let i = 0; i < steps.length; i++) {
    try { steps[i].apply(target); } catch (e) { failedAt = i; error = e.message; break; }
  }
  if (atomic && failedAt === null) Object.assign(state, target);
  return { ok: failedAt === null, failedAt, error };
}

// ---- 불변 조건 ----
// 체력은 항상 0 이상 최대 이하
export function checkHp(hp, max) {
  if (hp > max) return { ok: false, msg: `hp ${hp} > 최대 ${max}` };
  if (hp < 0) return { ok: false, msg: `hp ${hp} < 0` };
  return { ok: true, msg: `0 ≤ hp ≤ ${max}` };
}

// 체력을 바꾸는 유일한 길. guarded면 범위 안으로 자른다.
export function changeHp(hp, delta, { max, guarded }) {
  const next = hp + delta;
  return guarded ? Math.max(0, Math.min(max, next)) : next;
}

// ---- 공허하게 참 ----
// "모든 적이 쓰러졌나?" 목록이 비면 every()는 참(공허하게 참)이다.
export function allDefeated(list, { requireAny }) {
  const value = list.every((e) => e.dead) && !(requireAny && list.length === 0);
  return { value, checked: list.length, vacuous: list.length === 0 };
}

// ---- 퍼징 ----
// 세이브 파일: [버전, 체력, 아이템 개수 n, 아이템 번호 n개]
export const ITEMS = [{ name: '검' }, { name: '방패' }, { name: '물약' }, { name: '열쇠' }];

// 일부러 버그가 있는 로더: 깨진 파일을 거르려 하지만 두 검사가 하나씩 어긋나 있다(off-by-one).
// 길이가 딱 1 모자라거나 아이템 번호가 딱 4이면 undefined를 읽다가 던진다.
export function loadSave(bytes) {
  if (bytes[0] !== 1) return { ok: false, error: '버전이 다름' };
  const n = bytes[2];
  if (bytes.length < 2 + n) return { ok: false, error: '파일이 짧음' }; // 버그: 3 + n 이어야 함
  const items = [];
  for (let i = 0; i < n; i++) {
    const id = bytes[3 + i];
    if (id > ITEMS.length) return { ok: false, error: '모르는 아이템' }; // 버그: >= 이어야 함
    items.push(ITEMS[id].name);
  }
  return { ok: true, hp: bytes[1], items };
}

// 정상 입력을 무작위로 1~2군데 망가뜨린다: 바이트 바꾸기, 뒤 자르기, 바이트 끼워 넣기
export function mutate(bytes, rand) {
  const out = bytes.slice();
  const k = 1 + Math.floor(rand() * 2);
  for (let j = 0; j < k; j++) {
    const r = rand(), at = Math.floor(rand() * out.length);
    if (r < 0.6) out[at] = Math.floor(rand() * 256);
    else if (r < 0.8) out.length = Math.max(1, at);
    else out.splice(at, 0, Math.floor(rand() * 256));
  }
  return out;
}

// 입력 하나를 만들어 대상 함수에 넣고 결과를 분류한다
export function fuzzOnce(target, seedInput, rand) {
  const input = mutate(seedInput, rand);
  try {
    const res = target(input);
    return { input, outcome: res.ok ? 'ok' : 'rejected' };
  } catch (e) {
    return { input, outcome: 'crash', error: e.message };
  }
}

// ---- 속성 기반 테스트 ----
// 일부러 버그가 있는 랭킹 정렬: 점수를 키로 모으다 보니 같은 점수가 하나로 합쳐진다.
export function rankScores(scores) {
  const byScore = new Map(scores.map((s) => [s, s]));
  return [...byScore.values()].sort((a, b) => b - a);
}

// 성질: 결과는 내림차순이고, 입력과 같은 원소를 같은 개수만큼 갖는다
export function checkRankProperty(input, rank = rankScores) {
  const out = rank(input);
  if (out.length !== input.length) return { ok: false, why: `개수 ${input.length} → ${out.length}` };
  if (out.some((v, i) => i > 0 && out[i - 1] < v)) return { ok: false, why: '순서가 틀림' };
  const a = [...input].sort((x, y) => x - y), b = [...out].sort((x, y) => x - y);
  if (a.some((v, i) => v !== b[i])) return { ok: false, why: '원소가 바뀜' };
  return { ok: true, why: '' };
}

// 실패한 입력을 더 작게 줄인다: 원소 하나 빼기, 같은 값을 함께 0이나 절반으로.
// 여전히 실패하는 첫 후보로 옮겨 가며, 지나온 입력들을 돌려준다(마지막이 최소 반례).
export function shrink(input, fails) {
  const steps = [input];
  let cur = input;
  for (;;) {
    const cands = [];
    for (let i = 0; i < cur.length; i++) cands.push(cur.filter((_, j) => j !== i));
    for (const v of new Set(cur)) for (const to of [0, Math.floor(v / 2)]) if (to < v) cands.push(cur.map((x) => (x === v ? to : x)));
    const next = cands.find(fails);
    if (!next) return steps;
    steps.push(next);
    cur = next;
  }
}

// 무작위 점수 목록: 길이 0~maxLen, 값 0~maxVal
export function genScores(rand, maxLen, maxVal) {
  const n = Math.floor(rand() * (maxLen + 1));
  return Array.from({ length: n }, () => Math.floor(rand() * (maxVal + 1)));
}

// ---- 골든/스냅샷 테스트 ----
// 작은 HUD를 칸(셀) 격자로 그린다. 값: 0 바탕, 1 테두리, 2 체력바, 3 버튼, 4 글자 자리
export const HUD_W = 40, HUD_H = 24;
export function renderHud({ buttonY }) {
  const g = Array.from({ length: HUD_H }, () => new Array(HUD_W).fill(0));
  const rect = (x0, y0, w, h, v) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (g[y] && x < HUD_W) g[y][x] = v; };
  rect(0, 0, HUD_W, 1, 1); rect(0, HUD_H - 1, HUD_W, 1, 1); rect(0, 0, 1, HUD_H, 1); rect(HUD_W - 1, 0, 1, HUD_H, 1);
  rect(3, 3, 30, 3, 2); // 체력바
  rect(3, 9, 14, 2, 4); rect(3, 12, 20, 2, 4); // 글자 두 줄
  rect(25, buttonY, 12, 5, 3); // 버튼
  return g;
}

// 두 격자에서 값이 다른 칸
export function diffGrid(a, b) {
  const cells = [];
  for (let y = 0; y < a.length; y++) for (let x = 0; x < a[y].length; x++) if (a[y][x] !== b[y][x]) cells.push([x, y]);
  return { count: cells.length, cells };
}

// 흔한 단위 테스트: "있기만 하면" 통과
export function presenceChecks(g) {
  const has = (v) => g.some((row) => row.includes(v));
  return [{ name: '체력바 있음', ok: has(2) }, { name: '버튼 있음', ok: has(3) }, { name: '글자 있음', ok: has(4) }];
}

// ---- 회귀 게이트 ----
// 테스트가 하나라도 실패하거나 프레임 시간이 예산을 넘으면 병합/배포를 막는다
export function regressionGate({ passed, total, frameMs }, { enabled, budgetMs }) {
  const reasons = [];
  if (passed < total) reasons.push(`테스트 ${total - passed}개 실패`);
  if (frameMs > budgetMs) reasons.push(`프레임 ${frameMs}ms > ${budgetMs}ms`);
  return { pass: !enabled || reasons.length === 0, reasons };
}
