// 재질 및 표면(mat-b) 단위의 계산. 그림(캔버스)은 쓰지 않는다.

// ---- 텍스처 반복과 봄빙 ----
const mod = (a, n) => ((a % n) + n) % n;

export function tiledLookup(tile, x, y) {
  return tile.px[mod(y, tile.size) * tile.size + mod(x, tile.size)];
}

// 한 칸을 오른쪽으로 period만큼 옮긴 칸과 같은 값인 비율 (1이면 완전 반복). only가 있으면 그 값의 텍셀만 센다.
export function repeatScore(look, w, h, period, only = () => true) {
  let same = 0, n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = look(x, y);
    if (!only(v)) continue;
    n++;
    if (v === look(x + period, y)) same++;
  }
  return n ? same / n : 0;
}

// 정수 좌표 → [0,1) 결정론적 난수
export function hash2(x, y, seed = 1) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// 칸(cell)마다 무늬를 0/90/180/270도 회전하고 임의로 밀어서 찍는다
export function bombCell(cx, cy, size, seed) {
  return {
    rot: Math.floor(hash2(cx, cy, seed) * 4),
    ox: Math.floor(hash2(cx, cy, seed + 101) * size),
    oy: Math.floor(hash2(cx, cy, seed + 202) * size),
  };
}

export function bombedLookup(tile, x, y, cell, seed) {
  const n = tile.size;
  const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
  const { rot, ox, oy } = bombCell(cx, cy, n, seed);
  let u = mod(x, cell) + ox, v = mod(y, cell) + oy;
  for (let r = 0; r < rot; r++) [u, v] = [n - 1 - mod(v, n), u];
  return tiledLookup(tile, u, v);
}

// 잔디 타일(이음매 없음): 바탕 3단계 + 눈에 띄는 꽃 1송이(+자 5칸)와 돌 1개
export const GRASS = { dark: 0, mid: 1, light: 2, flower: 3, rock: 4 };
export function makeGrassTile(size, seed) {
  const px = new Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const h = hash2(x, y, seed);
    px[y * size + x] = h < 0.25 ? GRASS.dark : h < 0.85 ? GRASS.mid : GRASS.light;
  }
  const set = (x, y, v) => { px[mod(y, size) * size + mod(x, size)] = v; };
  const fx = Math.floor(size * 0.3), fy = Math.floor(size * 0.3);
  for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1], [0, 0]]) set(fx + dx, fy + dy, GRASS.flower);
  const rx = Math.floor(size * 0.7), ry = Math.floor(size * 0.68);
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1]]) set(rx + dx, ry + dy, GRASS.rock);
  return { size, px };
}

// ---- 데칼 ----
// 표면: 세계 위치(x, y)와 텍셀 크기(tw x th, 텍셀 하나 = scale px). 데칼은 표면 국소 텍셀 좌표로 저장한다.
export function createSurface({ x, y, tw, th, scale = 1 }) {
  return { x, y, tw, th, scale, decals: [] };
}

export function stampDecal(surface, wx, wy, decal) {
  const d = { u: Math.floor((wx - surface.x) / surface.scale), v: Math.floor((wy - surface.y) / surface.scale), decal };
  surface.decals.push(d);
  return d;
}

// 표면 텍셀마다 덮인 데칼 값 (없으면 0). 표면 밖으로 나간 부분은 잘린다.
export function decalMask(surface) {
  const { tw, th } = surface;
  const out = new Array(tw * th).fill(0);
  for (const { u, v, decal } of surface.decals) {
    const n = decal.size, h = Math.floor(n / 2);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const val = decal.px[j * n + i];
      const x = u - h + i, y = v - h + j;
      if (!val || x < 0 || y < 0 || x >= tw || y >= th) continue;
      out[y * tw + x] = val;
    }
  }
  return out;
}

// ---- 노출 기반 마스크 (풍화/마모, 눈 축적) ----
// 칸 격자: 1 = 단단한 칸. 격자 아래쪽 밖은 땅(단단함), 위쪽 밖은 하늘, 옆 밖은 가장자리 칸이 이어진다고 본다.
export function solidGrid(w, h, rects) {
  const cells = new Uint8Array(w * h);
  for (const r of rects) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
    if (x >= 0 && y >= 0 && x < w && y < h) cells[y * w + x] = 1;
  }
  return { w, h, cells };
}

export function solidAt(g, x, y) {
  if (y >= g.h) return 1;
  if (y < 0) return 0;
  return g.cells[y * g.w + Math.max(0, Math.min(g.w - 1, x))];
}

// 주변 (2r+1)^2 칸 중 빈 칸 비율: 바깥 모서리일수록 크고, 안쪽 구석일수록 작다
export function exposure(g, x, y, r) {
  let open = 0, n = 0;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (!dx && !dy) continue;
    n++;
    if (!solidAt(g, x + dx, y + dy)) open++;
  }
  return open / n;
}

// 풍화 마스크: 나이(age 0~1)가 들수록 바깥 모서리부터 벗겨지고(wear), 안쪽 구석부터 때가 낀다(grime).
export const WEATHER = { none: 0, wear: 1, grime: 2 };
// jitter > 0 이면 칸마다 노출값을 조금씩 흔들어 경계가 긁힌 듯 들쭉날쭉해진다.
export function weatherAt(g, x, y, { r = 2, age = 1, jitter = 0 } = {}) {
  if (!solidAt(g, x, y)) return WEATHER.none;
  const e0 = exposure(g, x, y, r);
  const e = e0 && e0 + (hash2(x, y, 77) - 0.5) * jitter;
  if (e === 0) return WEATHER.none;
  if (e >= 0.8 - 0.33 * age) return WEATHER.wear;
  // 때는 겉면 칸(바로 옆 8칸 중 빈 칸이 있음)에만 낀다
  if (e <= 0.1 + 0.25 * age && exposure(g, x, y, 1) > 0) return WEATHER.grime;
  return WEATHER.none;
}

// 눈 축적: 윗면(위 칸이 빔)이고, 하늘이 보이고(위로 막힌 칸이 없음), 경사가 maxSlope 이하인 칸에만 1
export const isTop = (g, x, y) => !!solidAt(g, x, y) && !solidAt(g, x, y - 1);
export function skyVisible(g, x, y) {
  for (let yy = y - 1; yy >= 0; yy--) if (solidAt(g, x, yy)) return false;
  return true;
}
// 이웃 열에서 y 근처(위아래 4칸)의 윗면 높이. 없으면 y.
function topNear(g, x, y) {
  for (let d = 0; d <= 4; d++) {
    if (isTop(g, x, y - d)) return y - d;
    if (isTop(g, x, y + d)) return y + d;
  }
  return y;
}
export function slopeAt(g, x, y) {
  return Math.abs(topNear(g, x + 1, y) - topNear(g, x - 1, y)) / 2;
}
export function snowAt(g, x, y, { maxSlope = 1 } = {}) {
  if (!isTop(g, x, y) || !skyVisible(g, x, y)) return 0;
  return slopeAt(g, x, y) <= maxSlope ? 1 : 0;
}

// ---- 재질 레이어링/블렌딩 ----
// 아래 재질의 높이 h(0=틈, 1=돌 윗면)와 위 재질 양 amount(0~1)로 위 재질 비율을 정한다.
// linear: 높이와 상관없이 amount만큼 섞음. height: 물이 차오르듯 낮은 곳(틈)부터 덮음.
export function layerWeight(h, amount, { mode = 'height', soft = 0.15 } = {}) {
  if (mode === 'linear') return amount;
  return Math.max(0, Math.min(1, (amount - h) / soft));
}

// 자갈 돌벽 높이 지도: 칸마다 흔든 점 하나(돌 중심). 가장 가까운 두 중심까지 거리 차이가 작을수록 틈(0).
export function cobbleHeights(w, h, cell, seed) {
  const pts = [];
  for (let j = -1; j <= Math.ceil(h / cell); j++) for (let i = -1; i <= Math.ceil(w / cell); i++) {
    pts.push({ x: (i + 0.2 + hash2(i, j, seed) * 0.6) * cell, y: (j + 0.2 + hash2(i, j, seed + 1) * 0.6) * cell });
  }
  const out = new Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let d1 = Infinity, d2 = Infinity;
    for (const p of pts) {
      const dx = p.x - x - 0.5, dy = p.y - y - 0.5;
      if (Math.abs(dx) > cell * 2 || Math.abs(dy) > cell * 2) continue;
      const d = Math.hypot(dx, dy);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    out[y * w + x] = Math.min(1, (d2 - d1) / (cell * 0.5));
  }
  return { w, rows: h, h: out, centers: pts.filter((p) => p.x >= 0 && p.y >= 0 && p.x < w && p.y < h) };
}

// ---- 텍셀 밀도 ----
// 물체 크기 1m당 텍스처 픽셀 수
export const texelDensity = (texPx, worldMeters) => texPx / worldMeters;
// 목표 밀도를 맞추는 텍스처 크기(px)
export const textureSizeFor = (worldMeters, density) => Math.round(worldMeters * density);

// ---- 젖음/물웅덩이 ----
// 열마다 땅 높이 ground[i]와 물 깊이 water[i]. 이웃 열과 수면 높이 차의 절반씩 물을 옮기기를 반복하면
// 높은 곳의 물이 낮은 곳으로 흘러 웅덩이가 된다. 물의 총량은 그대로다. (water를 바꾼다)
export function settleWater(ground, water, iters = 1) {
  for (let k = 0; k < iters; k++) {
    for (let i = 0; i < ground.length - 1; i++) {
      const d = (ground[i] + water[i] - ground[i + 1] - water[i + 1]) / 2;
      const move = d > 0 ? Math.min(d, water[i]) : -Math.min(-d, water[i + 1]);
      water[i] -= move; water[i + 1] += move;
    }
  }
  return water;
}

// 젖은 표면: 물이 스며들어 색이 진해지고(최대 35% 어둡게) 표면이 매끈해져 반짝임(gloss)이 생긴다.
export function wetLook(rgb, wet) {
  const w = Math.max(0, Math.min(1, wet));
  return { color: rgb.map((v) => Math.round(v * (1 - 0.35 * w))), gloss: 0.8 * w };
}

// ---- 디테일 맵 ----
// 카메라 확대 배율(zoom)이 far 이하면 0, near 이상이면 1. 그 사이는 선형.
export function detailWeight(zoom, { far = 1.5, near = 4 } = {}) {
  return Math.max(0, Math.min(1, (zoom - far) / (near - far)));
}
// 디테일 값 d(0~1, 평균 0.5)를 바탕 밝기에 곱해 자잘한 명암만 더한다 (평균 밝기는 그대로).
export function applyDetail(base, d, weight, amp = 0.7) {
  return base * (1 + (d - 0.5) * amp * weight);
}

// ---- 트라이플래너 매핑 (2D: 위에서 찍기 + 옆에서 찍기) ----
// 법선 (nx, ny)의 성분 크기를 sharp 제곱해 정규화한 비중. 평평한 윗면은 위 투영, 수직 벽은 옆 투영.
export function triplanarWeights(nx, ny, sharp = 1) {
  const t = Math.abs(ny) ** sharp, s = Math.abs(nx) ** sharp;
  return { top: t / (t + s), side: s / (t + s) };
}

// ---- 변위/테셀레이션 ----
// x0~x1 선분을 segments 조각으로 잘게 쪼갠 정점들 (y = 0)
export function tessellate(x0, x1, segments) {
  return Array.from({ length: segments + 1 }, (_, i) => ({ x: x0 + ((x1 - x0) * i) / segments, y: 0 }));
}
// 정점마다 높이 지도 값만큼 실제로 밀어 올린다 (y = 높이)
export const displace = (pts, heightAt) => pts.map((p) => ({ x: p.x, y: heightAt(p.x) }));
// 정점 사이를 직선으로 이은 표면의 x 위치 높이
export function surfaceY(pts, x) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if (x >= a.x && x <= b.x) return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x || 1);
  }
  return x < pts[0].x ? pts[0].y : pts.at(-1).y;
}

// ---- 가상 텍스처링 ----
// 화면(뷰 사각형)과 겹치는 페이지 번호들 (행 우선). 오른쪽·아래 끝은 포함하지 않는다.
export function visiblePages(view, page, cols, rows) {
  const c0 = Math.max(0, Math.floor(view.x / page)), c1 = Math.min(cols - 1, Math.ceil((view.x + view.w) / page) - 1);
  const r0 = Math.max(0, Math.floor(view.y / page)), r1 = Math.min(rows - 1, Math.ceil((view.y + view.h) / page) - 1);
  const out = [];
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) out.push(r * cols + c);
  return out;
}

// 물리 메모리에 올라간 페이지 (페이지 → 마지막으로 쓴 시각). 자리가 모자라면 가장 오래 안 쓴 페이지를 내보낸다.
export const createPageCache = (capacity) => ({ capacity, pages: new Map() });
export function requestPages(cache, needed, time) {
  const loaded = [], evicted = [];
  for (const p of needed) {
    if (cache.pages.has(p)) { cache.pages.set(p, time); continue; }
    if (cache.pages.size >= cache.capacity) {
      let old = null, oldT = Infinity;
      for (const [k, t] of cache.pages) if (!needed.includes(k) && t < oldT) { old = k; oldT = t; }
      if (old === null) continue; // 화면에 필요한 페이지만으로 가득 참
      cache.pages.delete(old); evicted.push(old);
    }
    cache.pages.set(p, time); loaded.push(p);
  }
  return { loaded, evicted };
}

// ---- 스캔/사진측량 ----
// 표면 점 p가 카메라에 찍히는가: 표면에서 바깥(법선) 쪽으로 조금 띄운 곳부터 카메라까지 1px씩 걸으며
// 바위 속(sdf < 0)을 지나면 가려진 것이다.
export function sdfNormal(sdf, x, y) {
  const nx = sdf(x + 0.5, y) - sdf(x - 0.5, y), ny = sdf(x, y + 0.5) - sdf(x, y - 0.5), l = Math.hypot(nx, ny) || 1;
  return { x: nx / l, y: ny / l };
}
export function seenFrom(sdf, cam, p) {
  const n = sdfNormal(sdf, p.x, p.y);
  if (n.x * (cam.x - p.x) + n.y * (cam.y - p.y) <= 0) return false; // 카메라 반대쪽을 보는 면
  const sx = p.x + n.x * 1.5, sy = p.y + n.y * 1.5;
  const dx = cam.x - sx, dy = cam.y - sy, len = Math.hypot(dx, dy);
  for (let t = 0; t < len; t += 1) if (sdf(sx + (dx * t) / len, sy + (dy * t) / len) < 0) return false;
  return true;
}
