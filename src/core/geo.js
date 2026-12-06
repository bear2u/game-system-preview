// 지오메트리 및 디테일 단위: 천·머리카락(Verlet), 알파 합성, OIT, 스키닝, 실루엣 등 순수 계산.

// ---- Verlet 질점-스프링 ----
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// cols x rows 격자. 점 i = r * cols + c. 가로·세로 이웃을 스프링(거리 제약)으로 잇는다.
export function createCloth({ cols, rows, spacing, x = 0, y = 0 }) {
  const pts = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const px = x + c * spacing, py = y + r * spacing;
    pts.push({ x: px, y: py, px, py });
  }
  const cons = [];
  const link = (a, b) => cons.push({ a, b, len: dist(pts[a], pts[b]) });
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = r * cols + c;
    if (c + 1 < cols) link(i, i + 1);
    if (r + 1 < rows) link(i, i + cols);
  }
  return { cols, rows, pts, cons };
}

// 머리카락 한 가닥: 뿌리 (x, y)에서 방향 (dx, dy)로 뻗은 사슬. bend > 0이면 점 c를 앞 마디(a→b)를
// 곧게 이은 자리 쪽으로 세기 bend만큼 당겨 휘는 것을 버틴다(곧게 펴려는 힘).
export function createStrand({ x, y, dx, dy, segments, len, bend = 0 }) {
  const n = Math.hypot(dx, dy) || 1;
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const px = x + (dx / n) * len * i, py = y + (dy / n) * len * i;
    pts.push({ x: px, y: py, px, py });
  }
  const cons = [];
  for (let i = 0; i < segments; i++) cons.push({ a: i, b: i + 1, len });
  if (bend > 0) for (let i = 0; i + 2 <= segments; i++) cons.push({ a: i, b: i + 1, c: i + 2, k: bend });
  return { cols: 1, rows: segments + 1, pts, cons };
}

// 한 스텝: 관성 + 중력 + 바람으로 움직이고, 거리 제약을 여러 번 풀고, 고정점(pins)을 앵커 자리에 둔다.
export function stepCloth(cl, { gravity = 0.25, wind = { x: 0, y: 0 }, damping = 0.98, iterations = 6, pins = [] } = {}) {
  for (const p of cl.pts) {
    const vx = (p.x - p.px) * damping, vy = (p.y - p.py) * damping;
    p.px = p.x; p.py = p.y;
    p.x += vx + wind.x; p.y += vy + gravity + wind.y;
  }
  const pinned = new Set(pins.map((q) => q.i));
  const place = () => { for (const q of pins) { cl.pts[q.i].x = q.x; cl.pts[q.i].y = q.y; } };
  place();
  for (let k = 0; k < iterations; k++) {
    for (const { a, b, c, len, k } of cl.cons) {
      if (c !== undefined) {
        const A = cl.pts[a], B = cl.pts[b], P = cl.pts[c];
        if (pinned.has(c)) continue;
        P.x += (2 * B.x - A.x - P.x) * k; P.y += (2 * B.y - A.y - P.y) * k;
        continue;
      }
      const A = cl.pts[a], B = cl.pts[b];
      const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1e-9;
      const diff = ((d - len) / d) * (k ?? 1);
      const wa = pinned.has(a) ? 0 : pinned.has(b) ? 1 : 0.5;
      const wb = pinned.has(b) ? 0 : pinned.has(a) ? 1 : 0.5;
      A.x += dx * diff * wa; A.y += dy * diff * wa;
      B.x -= dx * diff * wb; B.y -= dy * diff * wb;
    }
    place();
  }
  return cl;
}

// ---- 스키닝 (선형 블렌드 스키닝, 뼈 2개) ----
const rotAbout = (p, o, a) => {
  const c = Math.cos(a), s = Math.sin(a), dx = p.x - o.x, dy = p.y - o.y;
  return { x: o.x + dx * c - dy * s, y: o.y + dx * s + dy * c };
};

// 뼈1은 제자리, 뼈2는 팔꿈치를 중심으로 angle만큼 돈다. 정점 = (1-w)·뼈1 변환 + w·뼈2 변환.
export function skinVertex(p, w, { elbow, angle }) {
  const q = rotAbout(p, elbow, angle);
  return { x: p.x * (1 - w) + q.x * w, y: p.y * (1 - w) + q.y * w };
}

// 뼈2 무게: rigid는 팔꿈치 넘으면 1, 아니면 0. smooth는 팔꿈치 앞뒤 blend px에 걸쳐 0→1로 부드럽게.
export function armWeight(x, { L1, mode, blend = 20 }) {
  if (mode === 'rigid') return x > L1 ? 1 : 0;
  const t = Math.max(0, Math.min(1, (x - (L1 - blend)) / (2 * blend)));
  return t * t * (3 - 2 * t);
}

// 팔 메시: 길이 방향 n개 열, 열마다 위(y=-T)·아래(y=+T) 정점. 어깨 (0,0), 팔꿈치 (L1,0).
export function skinArm({ L1, L2, T, n, angle, mode, blend }) {
  const elbow = { x: L1, y: 0 };
  const top = [], bottom = [], weights = [];
  for (let i = 0; i < n; i++) {
    const x = ((L1 + L2) * i) / (n - 1);
    const w = armWeight(x, { L1, mode, blend });
    weights.push(w);
    top.push(skinVertex({ x, y: -T }, w, { elbow, angle }));
    bottom.push(skinVertex({ x, y: T }, w, { elbow, angle }));
  }
  return { top, bottom, weights, elbow };
}

// stretch: 가장 많이 늘어난 겉선 한 칸 / 원래 칸 길이. thickness: 가장 얇은 열의 두께 / 원래 두께(2T).
export function armMetrics({ top, bottom }, { L1, L2, T, n }) {
  const rest = (L1 + L2) / (n - 1);
  let stretch = 0, thickness = Infinity;
  for (let i = 0; i < n; i++) {
    thickness = Math.min(thickness, dist(top[i], bottom[i]) / (2 * T));
    if (i + 1 < n) stretch = Math.max(stretch, dist(top[i], top[i + 1]) / rest, dist(bottom[i], bottom[i + 1]) / rest);
  }
  return { stretch, thickness };
}

// 블렌드 셰이프: 기본 모양 + 무게 × (목표 모양 - 기본 모양).
export const blendShape = (base, target, w) => base.map((p, i) => ({ x: p.x + (target[i].x - p.x) * w, y: p.y + (target[i].y - p.y) * w }));

// ---- 투명 합성 ----
export const to8bit = (c) => c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255));

// 한 픽셀에 겹친 투명 층들을 주어진 순서대로 합성한다.
// 'over': 그린 순서대로 색 = 이전 색·(1-a) + 층 색·a (정렬 안 한 알파 블렌딩).
// 'sorted': 먼 것부터 정렬한 뒤 over (정답).
// 'wboit': 가중 합 OIT. 색·a·w(z)의 합과 a·w(z)의 합, (1-a)의 곱만 모으므로 순서가 바뀌어도 같다.
export const oitWeight = (z) => 1 / (z * z);
export function compositePixel(bg, layers, mode = 'over') {
  if (mode === 'wboit') {
    let acc = [0, 0, 0], accA = 0, reveal = 1;
    for (const L of layers) {
      const w = L.a * oitWeight(L.z);
      acc = acc.map((v, k) => v + L.color[k] * w);
      accA += w; reveal *= 1 - L.a;
    }
    if (accA === 0) return bg.slice();
    return bg.map((b, k) => (acc[k] / accA) * (1 - reveal) + b * reveal);
  }
  if (mode === 'sorted') layers = [...layers].sort((p, q) => q.z - p.z); // 먼 것부터 (정답)
  let c = bg.slice();
  for (const L of layers) c = c.map((v, k) => v * (1 - L.a) + L.color[k] * L.a);
  return c;
}

// ---- 알파 테스트 / 알파 블렌딩 래스터라이저 ----
// layers: [{ color:[r,g,b], z (작을수록 가까움), alphaAt(x, y) }]를 주어진 순서대로 그린다.
// 깊이 버퍼: 이미 더 가까운 깊이가 적힌 픽셀은 건너뛴다.
// 'blend': 배경과 알파만큼 섞고, 깊이도 쓴다(그래서 먼 잎을 나중에 그리면 가까운 잎의 투명 테두리에 가려진다).
// 'test': 알파 < cutoff면 버리고(깊이도 안 씀), 아니면 불투명하게 색과 깊이를 쓴다.
export function rasterLeaves(layers, { w, h, bg, mode = 'test', cutoff = 0.5 }) {
  if (mode === 'a2c') return rasterA2C(layers, { w, h, bg });
  const color = new Float32Array(w * h * 3), depth = new Float32Array(w * h).fill(Infinity);
  for (let i = 0; i < w * h; i++) color.set(typeof bg === 'function' ? bg(i % w, Math.floor(i / w)) : bg, i * 3);
  for (const L of layers) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, a = L.alphaAt(x, y);
    if (a <= 0 || depth[i] <= L.z) continue;
    if (mode === 'blend') {
      for (let k = 0; k < 3; k++) color[i * 3 + k] = color[i * 3 + k] * (1 - a) + L.color[k] * a;
      depth[i] = L.z; // 반투명 테두리도 깊이를 쓴다(깊이 쓰기 켜짐)
      continue;
    }
    if (a < cutoff) continue;
    color.set(L.color, i * 3); depth[i] = L.z;
  }
  return { w, h, color, depth };
}

// 'a2c': 픽셀마다 표본 4개를 따로 칠하고(덮은 표본만 불투명하게, 표본별 깊이 검사) 마지막에 평균 낸다.
function rasterA2C(layers, { w, h, bg }) {
  const N = SAMPLES;
  const sc = new Float32Array(w * h * N * 3), sd = new Float32Array(w * h * N).fill(Infinity);
  for (let i = 0; i < w * h; i++) {
    const b = typeof bg === 'function' ? bg(i % w, Math.floor(i / w)) : bg;
    for (let j = 0; j < N; j++) sc.set(b, (i * N + j) * 3);
  }
  for (const L of layers) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = L.alphaAt(x, y);
    if (a <= 0) continue;
    const m = coverageMask(a, x, y), i = y * w + x;
    for (let j = 0; j < N; j++) {
      const k = i * N + j;
      if (!m[j] || sd[k] <= L.z) continue;
      sc.set(L.color, k * 3); sd[k] = L.z;
    }
  }
  const color = new Float32Array(w * h * 3);
  for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) {
    let sum = 0;
    for (let j = 0; j < N; j++) sum += sc[(i * N + j) * 3 + c];
    color[i * 3 + c] = sum / N;
  }
  return { w, h, color, samples: sc };
}

// 두 그림에서 8비트로 1 넘게 다른 픽셀 수.
export function diffPixels(a, b, tol = 1 / 255) {
  let n = 0;
  for (let i = 0; i < a.w * a.h; i++) {
    for (let k = 0; k < 3; k++) if (Math.abs(a.color[i * 3 + k] - b.color[i * 3 + k]) > tol) { n++; break; }
  }
  return n;
}

// 잎 모양 알파: 회전한 타원, 테두리가 soft px에 걸쳐 1→0으로 옅어진다(잎 텍스처의 알파 채널 흉내).
export function leafAlpha(x, y, { cx, cy, rx, ry, rot = 0, soft = 3 }) {
  const c = Math.cos(-rot), s = Math.sin(-rot);
  const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
  const u = dx * c - dy * s, v = dx * s + dy * c;
  const d = (Math.hypot(u / rx, v / ry) - 1) * Math.min(rx, ry);
  return Math.max(0, Math.min(1, 0.5 - d / soft));
}

// 알파 투 커버리지: 알파를 표본 4개 중 덮을 개수로 바꾼다. 시작 표본은 픽셀 자리마다 돌려 이웃이 다른 표본을 덮게 한다.
export const SAMPLES = 4;
export function coverageMask(a, x, y) {
  const n = Math.round(Math.max(0, Math.min(1, a)) * SAMPLES);
  const start = (x + y * 2) % SAMPLES;
  const m = new Array(SAMPLES).fill(false);
  for (let j = 0; j < n; j++) m[(start + j) % SAMPLES] = true;
  return m;
}

// ---- 실루엣 디테일 ----
// 반지름 r 원을 n각형으로 그리면 변 가운데가 원에서 r(1-cos(π/n))만큼 안으로 들어간다.
export const silhouetteError = (r, n) => r * (1 - Math.cos(Math.PI / n));

// 화면에서 반지름 r px인 원의 실루엣 오차를 maxErr px 이하로 만드는 가장 적은 변 수 (최소 6).
export const sidesForError = (r, maxErr) => Math.max(6, Math.ceil(Math.PI / Math.acos(Math.max(-1, 1 - maxErr / r))));

// ---- 모따기 엣지 / 엣지 마모 ----
// 면 밝기 = max(0, 법선·빛 방향). 빛 방향은 정규화해서 쓴다.
export function bevelShade(n, l) {
  const len = Math.hypot(...l);
  return Math.max(0, (n[0] * l[0] + n[1] * l[1] + n[2] * l[2]) / len);
}

// 엣지 마모 마스크: 가장자리에서 거리 d가 width·노이즈보다 작은 픽셀만 페인트가 벗겨진다(1).
// 노이즈는 3px 칸마다 고정된 값이라 조각조각 벗겨진 모양이 된다.
const hash2 = (x, y, seed) => {
  let t = (x * 374761393 + y * 668265263 + seed * 2147483647) >>> 0;
  t = Math.imul(t ^ (t >>> 13), 1274126177) >>> 0;
  return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
};
export function edgeWearMask(w, h, { width, seed = 1, cell = 3 }) {
  const m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = Math.min(x, y, w - 1 - x, h - 1 - y);
    const n = hash2(Math.floor(x / cell), Math.floor(y / cell), seed);
    m[y * w + x] = d + 1 < width * n ? 1 : 0;
  }
  return m;
}

// ---- 가상화된 지오메트리 / 메시릿 ----
// 단계 L 클러스터의 오차는 e0·2^L(월드 단위). 화면 오차 = 오차 × pxPerUnit가 budget px 이하인 가장 거친 단계.
export function pickLevel(e0, pxPerUnit, maxLevel, budgetPx = 1) {
  let L = 0;
  while (L < maxLevel && e0 * 2 ** (L + 1) * pxPerUnit <= budgetPx) L++;
  return L;
}

// 물체가 카메라 시야(부채꼴) 안에 걸치는가. 2D 위에서 본 장면.
export function inView(o, cam) {
  const dx = o.x - cam.x, dy = o.y - cam.y, d = Math.hypot(dx, dy);
  if (d <= o.r) return true;
  let da = Math.atan2(dy, dx) - cam.dir;
  da = Math.atan2(Math.sin(da), Math.cos(da));
  return Math.abs(da) - Math.asin(Math.min(1, o.r / d)) <= cam.fov / 2;
}

// 물체마다 그릴 삼각형·클러스터 수. virtualized면 시야 밖은 0, 안이면 거리로 단계를 골라 2^L배 줄인다.
export function meshletPlan(objs, cam, { tris0, clusters0, e0, maxLevel, virtualized }) {
  const items = objs.map((o) => {
    if (!virtualized) return { visible: true, level: 0, tris: tris0, clusters: clusters0 };
    if (!inView(o, cam)) return { visible: false, level: null, tris: 0, clusters: 0 };
    const d = Math.max(1e-6, Math.hypot(o.x - cam.x, o.y - cam.y));
    const level = pickLevel(e0, cam.focal / d, maxLevel);
    return { visible: true, level, tris: tris0 / 2 ** level, clusters: Math.max(1, clusters0 / 2 ** level) };
  });
  return { items, tris: items.reduce((a, i) => a + i.tris, 0) };
}

// ---- 메시 셰이더 ----
// 작업(task) 단계: 메시릿이 시야 밖이거나, 법선 원뿔 전체가 카메라 반대쪽을 보면(뒷면) 정점 처리 전에 버린다.
export function meshletSurvives(m, cam) {
  if (!inView(m, cam)) return false;
  const vx = m.x - cam.x, vy = m.y - cam.y, d = Math.hypot(vx, vy) || 1;
  return (m.nx * vx + m.ny * vy) / d < Math.sin(m.spread);
}

// 원 둘레를 count개 메시릿으로 나눈 물체(위에서 본 단면). 메시릿마다 정점 verts개.
export function ringMeshlets({ x, y, r, count, verts, id = 0 }) {
  return Array.from({ length: count }, (_, k) => {
    const a = ((k + 0.5) / count) * Math.PI * 2;
    return { id, k, a0: (k / count) * Math.PI * 2, a1: ((k + 1) / count) * Math.PI * 2, cx: x, cy: y, R: r,
      x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, r: r * Math.sin(Math.PI / count) + 0.5,
      nx: Math.cos(a), ny: Math.sin(a), spread: Math.PI / count, verts };
  });
}

// 기존 파이프라인은 모든 정점을 정점 셰이더로 처리한 뒤에야 뒷면·화면 밖을 버린다.
// 메시 셰이더 파이프라인은 작업 단계에서 메시릿째 먼저 버리고 남은 것만 정점을 처리한다.
export function pipelineCounts(meshlets, cam, { meshShader }) {
  const kept = meshlets.filter((m) => meshletSurvives(m, cam));
  const work = meshShader ? kept : meshlets;
  return { total: meshlets.length, kept: kept.length, verts: work.reduce((a, m) => a + m.verts, 0) };
}
