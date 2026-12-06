// 3단계 작업 단위 fun-c (재미와 동기) 핵심 로직. 데모가 화면에 보여 주는 계산은 모두 여기서 한다.

// 디제틱 UI: 남은 탄 수만큼 총 몸통 표시등을 켠다
export const ammoLights = (ammo, max) => Array.from({ length: max }, (_, i) => i < ammo);

// 탄창: 다 쓰면 reloadFrames 뒤에 다시 가득 찬다
export function createGun({ max, reloadFrames }) {
  const g = {
    ammo: max, max, reloadLeft: 0,
    fire() {
      if (g.ammo <= 0) return false;
      g.ammo--;
      if (g.ammo === 0) g.reloadLeft = reloadFrames;
      return true;
    },
    tick() {
      if (g.reloadLeft <= 0) return;
      g.reloadLeft--;
      if (g.reloadLeft === 0) g.ammo = max;
    },
  };
  return g;
}

// 수집: 무엇을 모았고 무엇이 남았는지 센다
export function createCollection(ids) {
  const got = new Set();
  return {
    collect(id) { if (!ids.includes(id) || got.has(id)) return false; got.add(id); return true; },
    has: (id) => got.has(id),
    progress: () => ({ got: got.size, total: ids.length, missing: ids.filter((id) => !got.has(id)), complete: got.size === ids.length }),
  };
}

// 일일 리듬: 지금 시각(0~24)이 들어가는 일정 칸을 고른다
const inRange = (h, from, to) => (from <= to ? h >= from && h < to : h >= from || h < to);
export const scheduleAt = (schedule, hour) => schedule.find((e) => inRange(((hour % 24) + 24) % 24, e.from, e.to));

// 햇빛 양 0~1: 5~7시에 밝아지고 17~20시에 어두워진다
export function daylight(hour) {
  const h = ((hour % 24) + 24) % 24;
  if (h < 5 || h >= 20) return 0;
  if (h < 7) return (h - 5) / 2;
  if (h < 17) return 1;
  return (20 - h) / 3;
}

// 사진 모드: 들어가면 세상을 멈추고 HUD를 숨기고, 카메라를 플레이어 둘레 range 안에서 움직인다
export function createPhotoMode({ range }) {
  const p = {
    paused: false, hudVisible: true, cam: null, anchor: null,
    enter(at) { p.paused = true; p.hudVisible = false; p.anchor = { ...at }; p.cam = { ...at }; },
    move(dx, dy) {
      if (!p.paused) return;
      const clamp = (v, c) => Math.max(c - range, Math.min(c + range, v));
      p.cam = { x: clamp(p.cam.x + dx, p.anchor.x), y: clamp(p.cam.y + dy, p.anchor.y) };
    },
  };
  return p;
}

// 브레드크럼: 꺾인 길을 따라 spacing 간격으로 단서를 놓는다 (시작점 제외)
export function placeCrumbs(path, spacing) {
  const out = [];
  let carry = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    let d = spacing - carry;
    for (; d <= len + 1e-9; d += spacing) {
      const k = d / len;
      out.push({ x: Math.round(a.x + (b.x - a.x) * k), y: Math.round(a.y + (b.y - a.y) * k) });
    }
    carry = len - (d - spacing);
  }
  return out;
}

// 시야(view) 안에서 가장 가까운 단서. 없으면 null
export function nearestVisible(pos, crumbs, view) {
  let best = null, bestD = view;
  for (const c of crumbs) {
    const d = Math.hypot(c.x - pos.x, c.y - pos.y);
    if (d <= bestD) { best = c; bestD = d; }
  }
  return best;
}

// 황금 경로: 갈림길에서 끌림(appeal)에 비례해 가지를 고른다. u 는 0~1 난수
export function pickBranch(appeals, u) {
  const total = appeals.reduce((a, b) => a + b, 0);
  let acc = 0;
  for (let i = 0; i < appeals.length; i++) { acc += appeals[i] / total; if (u < acc) return i; }
  return appeals.length - 1;
}

// 갈림길 그래프를 따라 나갈 길이 없는 곳까지 걷는다
export function walkRoute(graph, start, rand) {
  const path = [start];
  let node = start;
  while (graph[node]?.length) {
    const exits = graph[node];
    node = exits[pickBranch(exits.map((e) => e.appeal), rand())].to;
    path.push(node);
  }
  return path;
}

// FTUE: 한 구간에서 떠나는 비율(가정한 모델). 새 조작이 한꺼번에 많을수록, 위험할수록 많이 떠난다
export const stageDropRate = ({ newSkills = 0, danger = 0 }) => +(0.02 + 0.05 * Math.max(0, newSkills - 1) + 0.1 * danger).toFixed(4);

// 구간마다 남은 플레이어 수
export function retention(stages, n) {
  const out = [];
  let left = n;
  for (const st of stages) { left = Math.round(left * (1 - stageDropRate(st))); out.push(left); }
  return out;
}

// 실행을 통한 학습(가정한 모델): 점프를 누르는 위치가 가장자리보다 얼마나 이른가.
// 직접 해 본 횟수(attempts)만큼 best 쪽으로 다가가고, 설명을 읽는 것으로는 바뀌지 않는다
export const jumpLead = (attempts, { first, best, rate }) => best + (first - best) * rate ** attempts;

// 사회적 존재감: 주민이 플레이어를 알아챈다. 가까우면 그쪽을 보고, 처음 radius 안에 들어올 때 한 번만 인사한다
export function createNpcMind({ radius }) {
  let greeted = false;
  return {
    see(npcX, playerX) {
      const near = Math.abs(playerX - npcX) <= radius;
      const greet = near && !greeted;
      if (greet) greeted = true;
      return { near, greet, face: near ? Math.sign(playerX - npcX) || 1 : null };
    },
  };
}

// 재플레이성 판단: 두 번째 판에서 선택, 결과, 발견 중 무엇이 달라졌나
export function replayDiff(a, b) {
  const choice = a.choices.join() !== b.choices.join();
  const result = a.ending !== b.ending;
  const discovery = b.found.some((x) => !a.found.includes(x));
  return { choice, result, discovery, count: [choice, result, discovery].filter(Boolean).length };
}
