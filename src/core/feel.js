// 게임 필 보조 장치들: 히트스톱, 트라우마 기반 화면 흔들림.

export function createHitstop() {
  let remaining = 0;
  return {
    trigger(frames) { remaining = Math.max(remaining, frames); },
    // 이번 프레임에 시뮬레이션을 진행해도 되면 true
    tick() {
      if (remaining > 0) { remaining -= 1; return false; }
      return true;
    },
    get remaining() { return remaining; },
  };
}

export function createTrauma({ decayPerFrame = 0.02, maxOffset = 8 } = {}) {
  let value = 0;
  return {
    add(amount) { value = Math.min(1, value + amount); },
    tick() { value = Math.max(0, value - decayPerFrame); },
    shakeAmount() { return maxOffset * value * value; },
    get value() { return value; },
  };
}

// 입력 버퍼: 지금 쓸 수 없는 입력을 window 프레임 동안 기억한다.
export function createInputBuffer({ window = 0 } = {}) {
  let pressedAt = null;
  return {
    press(frame) { pressedAt = frame; },
    take(frame) {
      if (pressedAt === null || window <= 0 || frame - pressedAt > window) return false;
      pressedAt = null;
      return true;
    },
    peek(frame) { return pressedAt !== null && window > 0 && frame - pressedAt <= window; },
  };
}

// 카메라 감쇠: 매 프레임 남은 거리의 k 만큼 다가간다.
export const follow = (current, target, k) => current + (target - current) * k;

// 카메라 선행: 속도 방향으로 최대 distance 만큼 앞을 본다.
export const lookahead = (v, { maxSpeed, distance }) => Math.max(-1, Math.min(1, v / maxSpeed)) * distance;

export const ease = {
  linear: (t) => t,
  inCubic: (t) => t * t * t,
  outCubic: (t) => 1 - (1 - t) ** 3,
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  outBack: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2; },
};

// 원형 데드존: 반경 안은 0, 밖은 0~1 로 다시 펼친다.
export function deadzone(x, y, inner) {
  const m = Math.hypot(x, y);
  if (m <= inner) return { x: 0, y: 0 };
  const k = Math.min(1, (m - inner) / (1 - inner)) / m;
  return { x: x * k, y: y * k };
}

export const responseCurve = (v, exponent) => Math.sign(v) * Math.abs(v) ** exponent;

// 2본 IK: 뿌리(ax,ay), 길이 l1,l2, 목표(tx,ty). bend 는 무릎이 굽는 방향(+1/-1).
export function solveIK2(ax, ay, l1, l2, tx, ty, bend = 1) {
  const dx = tx - ax, dy = ty - ay;
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 1e-9);
  const base = Math.atan2(dy, dx);
  const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const a = base - bend * Math.acos(Math.max(-1, Math.min(1, cosA)));
  const kx = ax + Math.cos(a) * l1, ky = ay + Math.sin(a) * l1;
  const ea = Math.atan2(ay + Math.sin(base) * d - ky, ax + Math.cos(base) * d - kx);
  return { kx, ky, ex: kx + Math.cos(ea) * l2, ey: ky + Math.sin(ea) * l2 };
}

// 조준 보조: 원뿔 안의 가장 가까운 목표 쪽으로 조준 각도를 strength 만큼 당긴다.
export function aimAssist(angle, from, targets, { cone, strength }) {
  let best = null;
  for (const t of targets) {
    const ta = Math.atan2(t.y - from.y, t.x - from.x);
    const diff = Math.atan2(Math.sin(ta - angle), Math.cos(ta - angle));
    if (Math.abs(diff) <= cone && (!best || Math.abs(diff) < Math.abs(best))) best = diff;
  }
  return best === null ? angle : angle + best * strength;
}

// 래그돌: 베를레 적분 점 + 거리 제약.
export function createRagdoll(x, y) {
  const P = (dx, dy) => ({ x: x + dx, y: y + dy, px: x + dx, py: y + dy });
  const pts = [P(0, -30), P(0, -20), P(0, -6), P(-12, -18), P(12, -18), P(-5, 10), P(5, 10)];
  const links = [[0, 1], [1, 2], [1, 3], [1, 4], [2, 5], [2, 6], [3, 4], [5, 6], [0, 2]].map(([a, b]) => [a, b, Math.hypot(pts[a].x - pts[b].x, pts[a].y - pts[b].y)]);
  // 팔·다리 사이 거리는 최소 길이만 지키는 느슨한 제약으로 쓴다
  const loose = new Set([6, 7]);
  return { pts, links, loose };
}

export function stepRagdoll(rd, { floorY = Infinity, heightAt = null, gravity = 0.35, upright = 0, push = null } = {}) {
  for (const p of rd.pts) {
    const vx = (p.x - p.px) * 0.99, vy = (p.y - p.py) * 0.99;
    p.px = p.x; p.py = p.y;
    p.x += vx; p.y += vy + gravity;
  }
  if (push) { for (const [i, fx, fy] of push) { rd.pts[i].x += fx; rd.pts[i].y += fy; } }
  if (upright > 0) {
    // 액티브 래그돌: 머리를 골반 위로, 발을 골반 아래로 끌어당긴다
    const [head, , pelvis, , , lf, rf] = rd.pts;
    head.x += (pelvis.x - head.x) * upright; head.y += (pelvis.y - 24 - head.y) * upright;
    lf.x += (pelvis.x - 5 - lf.x) * upright * 0.5; rf.x += (pelvis.x + 5 - rf.x) * upright * 0.5;
  }
  for (let it = 0; it < 8; it++) {
    rd.links.forEach(([a, b, len], i) => {
      const A = rd.pts[a], B = rd.pts[b];
      const dx = B.x - A.x, dy = B.y - A.y;
      const d = Math.hypot(dx, dy) || 1e-6;
      if (rd.loose.has(i) && d >= len) return;
      const k = (d - len) / d / 2;
      A.x += dx * k; A.y += dy * k; B.x -= dx * k; B.y -= dy * k;
    });
    for (const p of rd.pts) {
      const g = heightAt ? heightAt(p.x) : floorY;
      if (p.y > g) { p.y = g; p.px = p.x - (p.x - p.px) * 0.6; }
    }
  }
}
