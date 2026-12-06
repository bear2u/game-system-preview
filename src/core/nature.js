// 자연 단위(nature)의 계산. 화면 좌표(y 아래로 증가). 난수는 rand() 인자로 받는다.

// ── 절차적 산포 ──
// 포아송 디스크 (Bridson): 활성 점 둘레 r~2r 고리에서 k번 후보를 뽑아, 격자로 이웃만 검사한다.
export function poissonDisk(w, h, r, rand, k = 30) {
  const cell = r / Math.SQRT2;
  const gw = Math.ceil(w / cell), gh = Math.ceil(h / cell);
  const grid = new Array(gw * gh).fill(-1);
  const pts = [];
  const put = (p) => { pts.push(p); grid[Math.floor(p.y / cell) * gw + Math.floor(p.x / cell)] = pts.length - 1; };
  const fits = (p) => {
    const gx = Math.floor(p.x / cell), gy = Math.floor(p.y / cell);
    for (let y = Math.max(0, gy - 2); y <= Math.min(gh - 1, gy + 2); y++) {
      for (let x = Math.max(0, gx - 2); x <= Math.min(gw - 1, gx + 2); x++) {
        const i = grid[y * gw + x];
        if (i >= 0 && Math.hypot(pts[i].x - p.x, pts[i].y - p.y) < r) return false;
      }
    }
    return true;
  };
  put({ x: rand() * w, y: rand() * h });
  const active = [0];
  while (active.length) {
    const ai = Math.floor(rand() * active.length);
    const a = pts[active[ai]];
    let found = false;
    for (let t = 0; t < k; t++) {
      const ang = rand() * Math.PI * 2, d = r * (1 + rand());
      const p = { x: a.x + Math.cos(ang) * d, y: a.y + Math.sin(ang) * d };
      if (p.x < 0 || p.x >= w || p.y < 0 || p.y >= h || !fits(p)) continue;
      put(p); active.push(pts.length - 1); found = true; break;
    }
    if (!found) active.splice(ai, 1);
  }
  return pts;
}

export function minDistance(pts) {
  let m = Infinity;
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) m = Math.min(m, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y));
  return m;
}

export function scatterRandom(n, w, h, rand) {
  return Array.from({ length: n }, () => ({ x: rand() * w, y: rand() * h }));
}

export function countClosePairs(pts, r) {
  let c = 0;
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) if (Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y) < r) c++;
  return c;
}

// ── 바람 애니메이션 ──
// 각도는 위쪽(세로)에서 시계 방향 라디안. 방향 벡터 = (sin a, -cos a).
const seg = (x0, y0, ang, len) => ({ x0, y0, x1: x0 + Math.sin(ang) * len, y1: y0 - Math.cos(ang) * len, ang });
const along = (s, f) => ({ x: s.x0 + (s.x1 - s.x0) * f, y: s.y0 + (s.y1 - s.y0) * f });

// mode 'rigid': 나무 전체가 밑동을 축으로 한 각도로 흔들린다.
// mode 'layered': 줄기(작고 느림) → 가지(중간) → 잎(크고 빠름)이 각자 위상으로 흔들리고, 부모의 각도를 물려받는다.
export function poseTree(tree, t, wind, mode = 'layered') {
  const w = (lvl, ph) => wind.amp[lvl] * Math.sin(2 * Math.PI * wind.freq[lvl] * t + ph);
  const rigid = mode === 'rigid';
  const trunkAng = rigid ? wind.rigidAmp * Math.sin(2 * Math.PI * wind.freq[0] * t) : w(0, 0);
  const trunk = seg(tree.base.x, tree.base.y, trunkAng, tree.trunkLen);
  const branches = [], leaves = [];
  tree.branches.forEach((b, bi) => {
    const o = along(trunk, b.at);
    const bs = seg(o.x, o.y, trunkAng + b.ang + (rigid ? 0 : w(1, bi * 1.7)), b.len);
    branches.push(bs);
    b.leaves.forEach((l, li) => {
      const lo = along(bs, l.at);
      leaves.push({ ...seg(lo.x, lo.y, bs.ang + l.ang + (rigid ? 0 : w(2, (bi * 3 + li) * 2.3)), l.len), branch: bi });
    });
  });
  return { trunk, branches, leaves };
}

// ── 풀 잎 ──
// 가닥 {x, ang}. 주인공 x에서 반경 안이면 바깥쪽으로 눕는 목표 각도로 빠르게, 아니면 0으로 천천히 돌아간다.
export function stepGrass(blades, heroX, p) {
  for (const b of blades) {
    const d = b.x - heroX;
    const inside = p.interact && Math.abs(d) < p.radius;
    const target = inside ? Math.sign(d || 1) * p.maxBend * (1 - Math.abs(d) / p.radius * 0.5) : 0;
    b.ang += (target - b.ang) * (inside ? p.pushRate : p.recoverRate);
  }
}

// ── 낙엽 ──
export const makeLeaf = (x, y, phase) => ({ x, y, vx: 0, vy: 0, phase, t: 0, rot: 0, landed: false });

// mode 'straight': 같은 속도로 곧게 떨어진다.
// mode 'flutter': 좌우로 오가며(진자처럼) 미끄러지고, 방향이 바뀌는 끝에서 더 빨리 떨어지며, 기울기가 움직임을 따른다.
export function stepLeaf(l, p) {
  if (l.landed) return;
  l.t++;
  if (p.mode === 'flutter') {
    const th = l.phase + p.omega * l.t;
    l.vx = p.swing * Math.cos(th) + p.wind;
    l.vy = p.fall * (0.35 + 0.65 * Math.abs(Math.sin(th)));
    l.rot = 0.6 * Math.cos(th);
  } else {
    l.vx = 0; l.vy = p.fall;
  }
  l.x += l.vx; l.y += l.vy;
  if (l.y >= p.ground) { l.y = p.ground; l.vx = 0; l.vy = 0; l.landed = true; }
}

// ── 나무 성장: L-시스템 ──
// 세대마다 모든 기호를 동시에 규칙으로 바꾼다. 규칙이 없는 기호는 그대로.
export function lsystem(axiom, rules, n) {
  let s = axiom;
  for (let g = 0; g < n; g++) s = [...s].map((c) => rules[c] ?? c).join('');
  return s;
}

// 거북이 해석: F = 앞으로 그리며 이동, + / - = 시계/반시계 회전, [ ] = 상태 저장/복원. 처음엔 위(heading 0)를 본다.
export function turtle(str, { angle, len, x = 0, y = 0, heading = 0 }) {
  const segs = [], stack = [];
  let st = { x, y, a: heading, depth: 0 };
  for (const c of str) {
    if (c === 'F') {
      const s = seg(st.x, st.y, st.a, len);
      segs.push({ ...s, depth: st.depth });
      st = { ...st, x: s.x1, y: s.y1 };
    } else if (c === '+') st = { ...st, a: st.a + angle };
    else if (c === '-') st = { ...st, a: st.a - angle };
    else if (c === '[') { stack.push(st); st = { ...st, depth: st.depth + 1 }; }
    else if (c === ']') st = stack.pop();
  }
  return segs;
}

// ── 나무 성장: 공간 식민화 ──
// 빈 공간에 흩어진 점(attractor)마다 영향 거리 안의 가장 가까운 마디를 끌어당긴다.
// 끌린 마디는 끌어당긴 방향들의 평균으로 한 걸음 새 마디를 내고, 마디가 kill 거리 안에 오면 그 점은 사라진다.
export const createColonizer = (root, attractors) => ({ nodes: [{ x: root.x, y: root.y, parent: -1 }], attractors: attractors.map((a) => ({ ...a })) });

export function stepColonize(st, p) {
  const pull = new Map();
  for (const a of st.attractors) {
    let best = -1, bd = p.influence;
    st.nodes.forEach((n, i) => { const d = Math.hypot(a.x - n.x, a.y - n.y); if (d < bd) { bd = d; best = i; } });
    if (best < 0) continue;
    const n = st.nodes[best], v = pull.get(best) || { x: 0, y: 0, near: a, nd: bd };
    v.x += (a.x - n.x) / bd; v.y += (a.y - n.y) / bd;
    if (bd < v.nd) { v.near = a; v.nd = bd; }
    pull.set(best, v);
  }
  let added = 0;
  if (pull.size === 0 && st.attractors.length) {
    // 아직 닿는 점이 없으면 줄기 끝에서 위로 자란다
    const i = st.nodes.length - 1, n = st.nodes[i];
    st.nodes.push({ x: n.x, y: n.y - p.step, parent: i }); added++;
  }
  const taken = (x, y) => st.nodes.some((o) => Math.hypot(o.x - x, o.y - y) < p.step * 0.5);
  for (const [i, v] of pull) {
    const n = st.nodes[i];
    let m = Math.hypot(v.x, v.y);
    let dx = v.x / m, dy = v.y / m;
    // 양쪽 점이 팽팽히 당겨 제자리를 맴돌면(평균 방향이 0이거나 이미 마디가 있는 곳) 가장 가까운 점 하나로 곧게 간다
    if (!(m > 1e-6) || taken(n.x + dx * p.step, n.y + dy * p.step)) {
      dx = v.near.x - n.x; dy = v.near.y - n.y; m = Math.hypot(dx, dy); dx /= m; dy /= m;
      if (taken(n.x + dx * p.step, n.y + dy * p.step)) continue;
    }
    st.nodes.push({ x: n.x + dx * p.step, y: n.y + dy * p.step, parent: i }); added++;
  }
  st.attractors = st.attractors.filter((a) => !st.nodes.some((n) => Math.hypot(a.x - n.x, a.y - n.y) < p.kill));
  return added;
}

// ── 생물군계 ──
// 높이 h, 습도 m (0~1) → 지면색·식물·밀도 묶음. 위에서부터 처음 맞는 규칙을 쓴다.
const BIOMES = [
  { name: '물', when: (h) => h < 0.35, ground: [70, 130, 200], plant: null, density: 0 },
  { name: '모래톱', when: (h) => h < 0.4, ground: [226, 210, 150], plant: null, density: 0 },
  { name: '설원', when: (h) => h > 0.72, ground: [240, 244, 248], plant: '침엽수', density: 0.25 },
  { name: '사막', when: (h, m) => m < 0.38, ground: [222, 178, 104], plant: '선인장', density: 0.2 },
  { name: '초원', when: (h, m) => m < 0.6, ground: [150, 200, 100], plant: '풀', density: 0.55 },
  { name: '숲', when: () => true, ground: [70, 130, 70], plant: '나무', density: 0.9 },
];
export const biomeAt = (h, m) => BIOMES.find((b) => b.when(h, m));

// 값 노이즈: 격자점마다 난수, 사이는 smoothstep 보간. fbm = 옥타브 2개(두 번째는 2배 촘촘, 절반 세기). (x, y)는 0~1.
function valueNoise(rand, cells) {
  const n = cells + 2, v = Array.from({ length: n * n }, () => rand());
  const sm = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = Math.max(0, x) * cells, fy = Math.max(0, y) * cells;
    const ix = Math.min(cells, Math.floor(fx)), iy = Math.min(cells, Math.floor(fy));
    const tx = sm(Math.min(1, fx - ix)), ty = sm(Math.min(1, fy - iy));
    const g = (i, j) => v[j * n + i];
    const top = g(ix, iy) + (g(ix + 1, iy) - g(ix, iy)) * tx;
    const bot = g(ix, iy + 1) + (g(ix + 1, iy + 1) - g(ix, iy + 1)) * tx;
    return top + (bot - top) * ty;
  };
}
export function fbm(rand, cells) {
  const a = valueNoise(rand, cells), b = valueNoise(rand, cells * 2);
  return (x, y) => (a(x, y) * 2 + b(x, y)) / 3;
}

// ── 나뭇잎 반투명 ──
// ndotl: 잎 앞면(보는 쪽) 법선·빛 방향 내적, vdotl: 시선·빛 방향 내적(-1이면 해를 정면으로 마주 봄),
// thickness: 빛이 지나는 잎 덩어리 두께(px). 앞면 확산광은 그대로, 뒤에서 온 빛은 반투명만큼 통과한다.
export function leafShade({ ndotl, vdotl, thickness }, p) {
  const diffuse = Math.max(0, ndotl);
  const transmit = p.translucency * Math.max(0, -ndotl) * Math.exp(-p.sigma * thickness) * (0.4 + 0.6 * Math.max(0, -vdotl) ** 2);
  return { diffuse, transmit };
}

// ── 지형 블렌딩 ──
// d: 바위 픽셀이 그 x의 지면보다 몇 px 위에 있나. 지면에 닿은 곳(d≤0)은 지형 색 1, 블렌드 높이 B 위는 0, 사이는 smoothstep.
export function terrainBlend(d, B) {
  if (d <= 0) return 1;
  if (B <= 0 || d >= B) return 0;
  const t = d / B;
  return 1 - t * t * (3 - 2 * t);
}

// 바위 밑면(bottom(x))과 지면(ground(x)) 사이에 비는 픽셀 수 (x0 ≤ x < x1)
export function gapUnder(bottom, ground, x0, x1) {
  let n = 0;
  for (let x = x0; x < x1; x++) n += Math.max(0, Math.round(ground(x) - bottom(x)));
  return n;
}

// ── 침식/수문학: 물방울 침식 ──
// 높이맵 map(w×h, 칸 중심이 정수 좌표)에서 (x, y)에 떨어진 물방울 하나를 굴린다.
// 경사를 따라 내려가며 속도·물·운반량 한계(capacity)를 계산해, 한계보다 적게 들고 있으면 깎고 많으면 쌓는다.
function heightGrad(map, w, x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), u = x - ix, v = y - iy;
  const a = map[iy * w + ix], b = map[iy * w + ix + 1], c = map[(iy + 1) * w + ix], d = map[(iy + 1) * w + ix + 1];
  return {
    h: a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v,
    gx: (b - a) * (1 - v) + (d - c) * v,
    gy: (c - a) * (1 - u) + (d - b) * u,
  };
}
function spread(map, w, x, y, amount) {
  const ix = Math.floor(x), iy = Math.floor(y), u = x - ix, v = y - iy;
  map[iy * w + ix] += amount * (1 - u) * (1 - v);
  map[iy * w + ix + 1] += amount * u * (1 - v);
  map[(iy + 1) * w + ix] += amount * (1 - u) * v;
  map[(iy + 1) * w + ix + 1] += amount * u * v;
}

export function erodeDroplet(map, w, h, x, y, p) {
  let dx = 0, dy = 0, speed = 1, water = 1, sediment = 0, eroded = 0, deposited = 0;
  const path = [{ x, y }];
  for (let i = 0; i < p.maxSteps; i++) {
    const g = heightGrad(map, w, x, y);
    dx = dx * p.inertia - g.gx * (1 - p.inertia);
    dy = dy * p.inertia - g.gy * (1 - p.inertia);
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) break;
    dx /= len; dy /= len;
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= w - 1 || ny >= h - 1) break;
    const dh = heightGrad(map, w, nx, ny).h - g.h;
    const cap = Math.max(-dh, p.minSlope) * speed * water * p.capacity;
    if (sediment > cap || dh > 0) {
      // 오르막이면 구덩이를 메울 만큼, 아니면 넘치는 만큼 일부를 내려놓는다
      const amt = dh > 0 ? Math.min(dh, sediment) : (sediment - cap) * p.deposit;
      sediment -= amt; deposited += amt;
      spread(map, w, x, y, amt);
    } else {
      const amt = Math.min((cap - sediment) * p.erode, -dh);
      sediment += amt; eroded += amt;
      spread(map, w, x, y, -amt);
    }
    speed = Math.sqrt(Math.max(0, speed * speed - dh * p.gravity));
    water *= 1 - p.evaporate;
    x = nx; y = ny;
    path.push({ x, y });
  }
  return { path, eroded, deposited, sediment };
}
