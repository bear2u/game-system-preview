// 성능(perf-b) 단위의 판정 로직. 데모(브라우저)와 테스트(node)가 함께 쓴다.

// ---- LOD(디테일 수준) ----
// 거리 기준선 [t1, t2, ...]: d < t1 이면 0(가장 자세히), t1 <= d < t2 이면 1, ...
export function selectLod(dist, thresholds) {
  let lod = 0;
  while (lod < thresholds.length && dist >= thresholds[lod]) lod++;
  return lod;
}

// 기준선 근처에서 단계가 깜빡이지 않게: 지금 단계를 벗어나려면 기준선을 margin 만큼 더 넘어야 한다
export function selectLodSticky(prev, dist, thresholds, margin) {
  const raw = selectLod(dist, thresholds);
  if (raw > prev && dist < thresholds[raw - 1] + margin) return raw - 1 > prev ? raw - 1 : prev;
  if (raw < prev && dist > thresholds[prev - 1] - margin) return prev;
  return raw;
}

// ---- 컬링(위에서 본 2D) ----
// cam: { x, y, dir }, view: { fov, far, minSize, walls }, obj: { x, y, r }
// 안 그려도 되는 이유를 하나 돌려준다(그려야 하면 null). 싼 검사부터: 시야각 → 거리 → 크기 → 가림.
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function cullReason(obj, cam, view) {
  const dx = obj.x - cam.x, dy = obj.y - cam.y;
  const d = Math.hypot(dx, dy);
  const half = d > obj.r ? Math.asin(obj.r / d) : Math.PI;
  if (Math.abs(wrapAngle(Math.atan2(dy, dx) - cam.dir)) - half > view.fov / 2) return 'frustum';
  if (d - obj.r > view.far) return 'distance';
  if (obj.r / d < view.minSize) return 'small';
  if (hiddenBehindWalls(cam, Math.atan2(dy, dx), half, d - obj.r, view.walls)) return 'occluded';
  return null;
}

// 카메라에서 방향 a로 쏜 광선이 벽 선분에 처음 닿는 거리 (안 닿으면 Infinity)
export function rayToWalls(cam, a, walls) {
  const ux = Math.cos(a), uy = Math.sin(a);
  let best = Infinity;
  for (const w of walls) {
    const ex = w.x2 - w.x1, ey = w.y2 - w.y1;
    const den = ux * ey - uy * ex;
    if (Math.abs(den) < 1e-9) continue;
    const qx = w.x1 - cam.x, qy = w.y1 - cam.y;
    const t = (qx * ey - qy * ex) / den;
    const u = (qx * uy - qy * ux) / den;
    if (t > 0 && u >= 0 && u <= 1 && t < best) best = t;
  }
  return best;
}

// 물체가 차지하는 각도 폭을 광선 몇 개로 훑어, 모든 광선이 물체보다 앞에서 벽에 막히면 가려진 것
const OCCLUSION_RAYS = 7;
function hiddenBehindWalls(cam, a, half, nearDist, walls) {
  if (!walls.length) return false;
  for (let i = 0; i < OCCLUSION_RAYS; i++) {
    const ai = a - half + (2 * half * i) / (OCCLUSION_RAYS - 1);
    if (!(rayToWalls(cam, ai, walls) < nearDist)) return false;
  }
  return true;
}

// 그리기 목록(drawn: 인덱스)과 이유별 탈락 수. enabled=false면 전부 그리기 목록에 넣는다.
export function cullAll(objs, cam, view, enabled = true) {
  const counts = { frustum: 0, distance: 0, small: 0, occluded: 0 };
  const reasons = objs.map((o) => (enabled ? cullReason(o, cam, view) : null));
  const drawn = [];
  reasons.forEach((r, i) => (r ? counts[r]++ : drawn.push(i)));
  return { drawn, counts, reasons };
}

// ---- 스트리밍(칸 격자) ----
// loaded: 메모리에 있는 칸 번호 Set, at: 플레이어가 있는 칸 {x, y}
// loadR 안의 빠진 칸을 가까운 순서로 budget개까지 불러오고, unloadR 밖의 칸은 내보낸다.
export function streamStep(loaded, at, { cols, rows, loadR, unloadR, budget }) {
  const dist = (i) => Math.hypot((i % cols) - at.x, Math.floor(i / cols) - at.y);
  const missing = [];
  for (let i = 0; i < cols * rows; i++) if (!loaded.has(i) && dist(i) <= loadR) missing.push(i);
  missing.sort((a, b) => dist(a) - dist(b));
  const unload = [...loaded].filter((i) => dist(i) > unloadR).sort((a, b) => a - b);
  return { load: missing.slice(0, budget), unload };
}

// ---- HLOD ----
// 묶음(cluster) 중심이 카메라에서 switchDist 이상 멀면 미리 합쳐 둔 덩어리 1개, 가까우면 구성원 하나하나를 그린다.
export function hlodDrawList(clusters, cam, switchDist) {
  const list = [];
  clusters.forEach((c, ci) => {
    if (Math.hypot(c.x - cam.x, c.y - cam.y) >= switchDist) list.push({ kind: 'proxy', cluster: ci });
    else c.members.forEach((m, mi) => list.push({ kind: 'member', cluster: ci, member: mi }));
  });
  return list;
}

// 볼록 껍질(모노톤 체인): 묶음의 모든 꼭짓점을 감싸는 다각형 = 합친 덩어리의 외곽
export function convexHull(points) {
  const p = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (list) => {
    const h = [];
    for (const q of list) {
      while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop();
      h.push(q);
    }
    h.pop();
    return h;
  };
  return [...half(p), ...half([...p].reverse())];
}

// ---- 임포스터 ----
// 미리 n방향에서 찍어 둔 사진 중 지금 보는 각도에 가장 가까운 것의 번호
export function impostorFrame(angle, n) {
  const k = Math.round(angle / ((Math.PI * 2) / n));
  return ((k % n) + n) % n;
}

// ---- 에셋 압축 ----
// BC1(DXT1) 방식 텍스처 압축: 4×4 칸마다 대표색 2개(RGB565, 2바이트씩) + 칸마다 2비트 번호(4바이트) = 8바이트.
// 대표색 사이를 1/3씩 섞은 4색 중 가장 가까운 색을 고른다.
const to565 = ([r, g, b]) => [Math.round((r * 31) / 255), Math.round((g * 63) / 255), Math.round((b * 31) / 255)];
const from565 = ([r, g, b]) => [Math.round((r * 255) / 31), Math.round((g * 255) / 63), Math.round((b * 255) / 31)];
const luma = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

export function encodeBC1(block) {
  let lo = block[0], hi = block[0];
  for (const p of block) { if (luma(p) < luma(lo)) lo = p; if (luma(p) > luma(hi)) hi = p; }
  const c0 = to565(hi), c1 = to565(lo);
  const pal = bc1Palette(c0, c1);
  const idx = block.map((p) => pal.reduce((best, q, i) => (dist2(p, q) < dist2(p, pal[best]) ? i : best), 0));
  return { c0, c1, idx };
}

function bc1Palette(c0, c1) {
  const a = from565(c0), b = from565(c1);
  return [a, b, mix(a, b, 1 / 3), mix(a, b, 2 / 3)];
}

export function decodeBC1({ c0, c1, idx }) {
  const pal = bc1Palette(c0, c1);
  return idx.map((i) => pal[i]);
}

// 텍스처 크기(바이트): 압축 없음 RGBA8 = 픽셀당 4바이트, BC1 = 4×4 칸당 8바이트
export function textureBytes(w, h, format) {
  if (format === 'bc1') return Math.ceil(w / 4) * Math.ceil(h / 4) * 8;
  return w * h * 4;
}

// 메시 꼭짓점 양자화: 좌표를 경계 상자 안의 bits비트 정수로 바꿔 저장했다가 되살린다
export function quantizeMesh(points, bits) {
  const levels = 2 ** bits - 1;
  const axis = (k) => {
    const lo = Math.min(...points.map((p) => p[k])), hi = Math.max(...points.map((p) => p[k]));
    const step = (hi - lo) / levels || 1;
    return (v) => lo + Math.round((v - lo) / step) * step;
  };
  const qx = axis('x'), qy = axis('y');
  return {
    points: points.map((p) => ({ x: qx(p.x), y: qy(p.y) })),
    rawBytes: points.length * 2 * 4,
    bytes: Math.ceil((points.length * 2 * bits) / 8),
  };
}

// ---- 셰이더 사전 컴파일/파이프라인 캐시 ----
// use(key)는 그 셰이더를 쓰기 전에 기다려야 하는 시간(ms)을 돌려준다.
// precompiled: 로딩 중에 미리 번역해 둔 셰이더 목록(지난번 저장한 파이프라인 캐시). saved()는 다음 실행용 목록.
export function createShaderCache({ compileMs, precompiled = [] }) {
  const ready = new Set(precompiled);
  return {
    saved: () => [...ready],
    use(key) {
      if (ready.has(key)) return 0;
      ready.add(key);
      return compileMs;
    },
  };
}

// ---- 계층적 Z 버퍼(HZB) ----
// 깊이(클수록 멂) 한 줄에서 위층으로 갈수록 두 칸을 "더 먼 쪽" 하나로 요약한다
export function buildHzb(depth) {
  const levels = [depth.slice()];
  while (levels.at(-1).length > 1) {
    const prev = levels.at(-1);
    levels.push(Array.from({ length: Math.ceil(prev.length / 2) }, (_, i) => Math.max(prev[i * 2], prev[i * 2 + 1] ?? -Infinity)));
  }
  return levels;
}

// 화면 칸 a~b를 덮고 가장 가까운 깊이가 near인 물체: 두 칸 이하로 덮이는 가장 낮은 층을 골라
// 그 칸들의 "가장 먼 깊이"보다 물체가 더 멀면 확실히 가려진 것
export function hzbTest(levels, a, b, near) {
  let k = 0;
  while ((b >> k) - (a >> k) > 1) k++;
  const cells = [];
  for (let i = a >> k; i <= b >> k; i++) cells.push(i);
  const far = Math.max(...cells.map((i) => levels[k][i]));
  return { level: k, cells, checks: cells.length, occluded: near > far };
}

// ---- 셰이더 순열 ----
// 옵션마다 고를 수 있는 값의 수를 곱하면 만들 수 있는 셰이더 변형 수
export function countPermutations(choices) {
  return choices.reduce((a, n) => a * n, 1);
}

// 장면의 재질들이 실제로 쓰는 조합 수 (켜진 옵션 names만 보고 같은 조합은 하나로 센다)
export function usedPermutations(materials, names) {
  return new Set(materials.map((m) => names.map((n) => m[n]).join('|'))).size;
}

// ---- 레지스터 압박/점유율 ----
// 워프(같이 움직이는 작업 묶음) 하나가 regsPerWarp만큼 레지스터를 잡으면 동시에 올릴 수 있는 워프 수
export function occupancy(regsPerWarp, { regFile, maxWarps }) {
  return Math.min(maxWarps, Math.floor(regFile / regsPerWarp));
}

// 워프들이 "계산 compute사이클 → 메모리 기다림 wait사이클"을 되풀이할 때, 계산기(ALU) 하나가 고르는 순서를 흉내 낸다.
// step()은 이번 사이클에 계산한 워프 번호(alu, 없으면 -1)와 워프별 상태('run' | 'ready' | 'wait')를 돌려준다.
export function createWarpSim({ warps, compute, wait }) {
  const ws = Array.from({ length: warps }, () => ({ left: compute, waitLeft: 0, waiting: false }));
  let cur = -1;
  let done = 0;
  return {
    get done() { return done; },
    step() {
      for (const w of ws) if (w.waiting) { if (w.waitLeft === 0) { w.waiting = false; w.left = compute; } else w.waitLeft--; }
      let pick = cur >= 0 && !ws[cur].waiting && ws[cur].left < compute ? cur : -1;
      for (let k = 1; pick < 0 && k <= warps; k++) {
        const i = (cur + k + warps) % warps;
        if (!ws[i].waiting) pick = i;
      }
      const states = ws.map((w, i) => (i === pick ? 'run' : w.waiting ? 'wait' : 'ready'));
      if (pick >= 0) {
        const w = ws[pick];
        w.left--;
        if (w.left === 0) { w.waiting = true; w.waitLeft = wait; done++; }
        cur = pick;
      }
      return { alu: pick, states };
    },
  };
}
