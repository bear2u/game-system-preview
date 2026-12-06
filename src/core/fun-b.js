// 재미와 동기 (fun-b) 단위의 계산 로직. 데모(브라우저)와 테스트(node)가 함께 쓴다.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// 러버밴딩: 앞선 상대와의 거리(gap, 뒤처지면 +)만큼 속도 배수를 1에서 밀거나 당긴다
export function rubberbandFactor(gap, { strength = 0, max = 0 } = {}) {
  return 1 + clamp(gap * strength, -max, max);
}

// 두 주자 레이스: 플레이어는 입력(go)으로 달리고, 라이벌은 늘 달린다. 둘 다 같은 러버밴딩 규칙을 받는다.
export function createRace({ playerSpeed, rivalSpeed, finish, rubberband }) {
  const racer = (base) => ({ x: 0, base, factor: 1, doneAt: null });
  return { player: racer(playerSpeed), rival: racer(rivalSpeed), finish, rubberband, t: 0 };
}

export function stepRace(r, { go }) {
  const move = (me, other, running) => {
    me.factor = rubberbandFactor(other.x - me.x, r.rubberband);
    if (me.doneAt !== null || !running) return;
    me.x = Math.min(r.finish, me.x + me.base * me.factor);
    if (me.x >= r.finish) me.doneAt = r.t;
  };
  const p = r.player, v = r.rival;
  const px = p.x;
  move(p, v, go);
  move(v, { x: px }, true);
  r.t++;
  return r;
}

// 위험 대비 보상: 성공 확률 × 보상 = 한 번 시도의 기대값
export const expectedReward = ({ p, reward }) => p * reward;
export function betterRoute(safe, risky) {
  const a = expectedReward(safe), b = expectedReward(risky);
  return a === b ? 'even' : a > b ? 'safe' : 'risky';
}

export function circleHitsRect(c, r) {
  const nx = clamp(c.x, r.x, r.x + r.w), ny = clamp(c.y, r.y, r.y + r.h);
  return (c.x - nx) ** 2 + (c.y - ny) ** 2 < c.r * c.r;
}

// 난이도 곡선/페이싱: 구간별 난이도(0~1). 둘 다 마지막 최고점(보스)은 1.0이다.
export const PACING = {
  ramp: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0],
  wave: [0.2, 0.5, 0.75, 0.3, 0.6, 0.85, 0.25, 0.65, 1.0, 0.3],
};

// 가상 플레이어 피로: 기준보다 어려우면 쌓이고, 쉬운 구간에서는 풀린다 (0~1)
export function stepFatigue(fatigue, intensity, { threshold, gain, recover }) {
  const d = intensity - threshold;
  return clamp(fatigue + (d > 0 ? d * gain : d * recover), 0, 1);
}

// 구간마다 segLen 프레임씩 진행. 피로가 1이 되면 그 프레임에 그만둔다.
export function runPacing(curve, segLen, model) {
  let fatigue = 0;
  const trace = [];
  for (let f = 0; f < curve.length * segLen; f++) {
    fatigue = stepFatigue(fatigue, curve[Math.floor(f / segLen)], model);
    trace.push(fatigue);
    if (fatigue >= 1) return { quitAt: f, trace };
  }
  return { quitAt: null, trace };
}

// 의미 있는 선택: b가 모든 수치에서 a 이상이고 하나라도 더 크면 a는 고를 이유가 없다(지배당함)
export function isDominated(a, b) {
  const keys = Object.keys(a);
  return keys.every((k) => b[k] >= a[k]) && keys.some((k) => b[k] > a[k]);
}

// a를 고르면 b에 비해 얻는 것과 포기하는 것
export function tradeoff(a, b) {
  const diff = Object.keys(a).map((k) => [k, a[k] - b[k]]);
  return { gains: diff.filter(([, d]) => d > 0), losses: diff.filter(([, d]) => d < 0) };
}

// 플레이어 주도권: 시작에서 목표까지 갈 수 있는 모든 길(지나는 행동 목록)을 찾는다
export function enumerateRoutes(edges, from, to, seen = new Set([from])) {
  if (from === to) return [[]];
  const out = [];
  for (const e of edges.filter((x) => x.from === from && !seen.has(x.to))) {
    for (const rest of enumerateRoutes(edges, e.to, to, new Set([...seen, e.to]))) out.push([e.via, ...rest]);
  }
  return out;
}

// 가상 플레이어: 좋아하는 행동이 들어간 길이 있으면 그 길, 없으면 처음 찾은 길
export const pickRoute = (routes, taste) => routes.find((r) => r.includes(taste)) || routes[0];

// 플레이어 표현: 칸마다 고를 수 있는 가짓수의 곱이 만들 수 있는 모습의 수다
export const loadoutCount = (slots) => Object.values(slots).reduce((n, opts) => n * opts.length, 1);

// 취향에 맞는 선택지가 있으면 그것, 없으면 그 칸의 첫 선택지
export const buildLoadout = (slots, taste) =>
  Object.fromEntries(Object.entries(slots).map(([k, opts]) => [k, opts.includes(taste[k]) ? taste[k] : opts[0]]));

export const distinctLooks = (loadouts) => new Set(loadouts.map((l) => JSON.stringify(l))).size;

// 샌드박스: 칸마다 쌓인 블록 수. base는 바닥 높이(구덩이는 음수).
// allowed가 있으면 목표 모드: 그 칸에서 goalLevel까지만 놓을 수 있다.
export function createSandbox({ base, maxLevel, allowed = null, goalLevel = null, toppleAt = 3 }) {
  return { base, h: base.map(() => 0), maxLevel, allowed, goalLevel, toppleAt, topples: 0 };
}

export const levels = (sb) => sb.h.map((n, i) => sb.base[i] + n);

export function placeBlock(sb, col) {
  const lv = sb.base[col] + sb.h[col];
  if (sb.allowed && (!sb.allowed.includes(col) || lv >= sb.goalLevel)) return 'rejected';
  if (lv >= sb.maxLevel) return 'rejected';
  sb.h[col]++;
  return 'placed';
}

// 이웃보다 toppleAt 이상 높은 칸의 맨 위 블록 하나를 더 낮은 이웃 쪽으로 떨어뜨린다 (한 번에 하나)
export function toppleStep(sb) {
  const lv = levels(sb);
  for (let i = 0; i < lv.length; i++) {
    if (sb.h[i] === 0) continue;
    const nb = [i - 1, i + 1].filter((j) => j >= 0 && j < lv.length && lv[i] - lv[j] >= sb.toppleAt);
    if (!nb.length) continue;
    const j = nb.reduce((a, b) => (lv[b] < lv[a] ? b : a));
    sb.h[i]--; sb.h[j]++; sb.topples++;
    return { from: i, to: j };
  }
  return null;
}

// 환경 스토리텔링: 주인공이 radius 안으로 다가간 단서를 본 것으로 기록한다 (한 번 보면 계속 남는다)
export function noticeClues(clues, heroX, radius, seen) {
  const out = new Set(seen);
  for (const c of clues) if (Math.abs(c.x - heroX) <= radius) out.add(c.id);
  return out;
}

// 주변 생명감: 우리 안을 서성이는 동물. 가끔 멈추거나 돌아서고, 울타리에 닿으면 되돌아간다.
export function wanderStep(c, rand, { x0, x1, speed = 0.6 }) {
  const r = rand();
  if (r < 0.03) c.vx = 0;
  else if (r < 0.08) c.vx = (rand() < 0.5 ? -1 : 1) * speed;
  c.x += c.vx;
  if (c.x < x0) { c.x = x0; c.vx = speed; }
  if (c.x > x1) { c.x = x1; c.vx = -speed; }
  return c;
}

// 관심 지점 밀도: 길(0~length) 위에서 볼거리 없이 이어지는 가장 긴 구간
export function maxGap(pois, length) {
  const xs = [0, ...[...pois].sort((a, b) => a - b), length];
  let g = 0;
  for (let i = 1; i < xs.length; i++) g = Math.max(g, xs[i] - xs[i - 1]);
  return g;
}

// 가상 플레이어 지루함: 볼거리를 지나면 0, 아니면 rate씩 쌓여 1에서 멈춘다
export const stepBoredom = (b, atPoi, rate) => (atPoi ? 0 : Math.min(1, b + rate));

// 위니/랜드마크: 높은 건물일수록 멀리서 보인다
export const sightRange = (h, { base, perHeight }) => base + h * perHeight;

// 가상 플레이어 한 걸음: 목표가 보이면 그쪽으로 곧장, 안 보이면 방향을 조금씩 틀며 헤맨다
export function steerToward(a, target, rand, o) {
  const dx = target.x - a.x, dy = target.y - a.y;
  const sees = Math.hypot(dx, dy) <= sightRange(target.h, o);
  const heading = sees ? Math.atan2(dy, dx) : a.heading + (rand() - 0.5) * (o.turn ?? 0.5);
  return { x: a.x + Math.cos(heading) * o.speed, y: a.y + Math.sin(heading) * o.speed, heading, sees };
}
