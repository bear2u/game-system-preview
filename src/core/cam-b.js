// 카메라(cam-b) 후처리와 안티앨리어싱 계산. 이미지는 { w, h, data(RGBA Uint8ClampedArray) } 순수 버퍼다.

export function makeImage(w, h, rgb = [0, 0, 0]) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { data[i * 4] = rgb[0]; data[i * 4 + 1] = rgb[1]; data[i * 4 + 2] = rgb[2]; data[i * 4 + 3] = 255; }
  return { w, h, data };
}
export const cloneImage = (img) => ({ w: img.w, h: img.h, data: new Uint8ClampedArray(img.data) });
export function getPx(img, x, y) { const i = (y * img.w + x) * 4; return [img.data[i], img.data[i + 1], img.data[i + 2]]; }
export function setPx(img, x, y, rgb) { const i = (y * img.w + x) * 4; img.data[i] = rgb[0]; img.data[i + 1] = rgb[1]; img.data[i + 2] = rgb[2]; img.data[i + 3] = 255; }

// 채널 c를 실수 좌표에서 쌍선형으로 읽는다 (가장자리는 고정)
function sample(img, fx, fy, c) {
  const x = Math.max(0, Math.min(img.w - 1, fx)), y = Math.max(0, Math.min(img.h - 1, fy));
  const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(img.w - 1, x0 + 1), y1 = Math.min(img.h - 1, y0 + 1);
  const tx = x - x0, ty = y - y0, d = img.data, w = img.w;
  const a = d[(y0 * w + x0) * 4 + c], b = d[(y0 * w + x1) * 4 + c], e = d[(y1 * w + x0) * 4 + c], f = d[(y1 * w + x1) * 4 + c];
  return (a * (1 - tx) + b * tx) * (1 - ty) + (e * (1 - tx) + f * tx) * ty;
}

// 색수차: 중심에서 멀수록 R은 바깥, B는 안쪽으로 k*거리만큼 밀린다.
export function chromaticOffset(x, y, w, h, k) {
  return Math.hypot(x - (w - 1) / 2, y - (h - 1) / 2) * k;
}
export function chromatic(img, k) {
  if (!k) return cloneImage(img);
  const out = cloneImage(img), cx = (img.w - 1) / 2, cy = (img.h - 1) / 2;
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    const dx = x - cx, dy = y - cy, i = (y * img.w + x) * 4;
    out.data[i] = sample(img, cx + dx / (1 + k), cy + dy / (1 + k), 0);
    out.data[i + 2] = sample(img, cx + dx / (1 - k), cy + dy / (1 - k), 2);
  }
  return out;
}

// 정수 좌표 + 시드 → 0..1 결정론 해시
export function hash01(x, y, seed) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// 필름 그레인/센서 노이즈: 어두울수록 진폭이 크다 (밝기 255에서 20%까지 줄어듦).
export const grainAmp = (luma, amount) => amount * (1 - 0.8 * luma / 255);
const lumaOf = (d, i) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];

// cell: 노이즈 알갱이 크기(px), region: {x0,y0,x1,y1} 안에만 적용
export function grain(img, amount, seed, { cell = 1, region = null } = {}) {
  const out = cloneImage(img);
  if (!amount) return out;
  const r = region || { x0: 0, y0: 0, x1: img.w, y1: img.h };
  for (let y = r.y0; y < r.y1; y++) for (let x = r.x0; x < r.x1; x++) {
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
    const n = hash01(cx, cy, seed) + hash01(cx + 7919, cy + 104729, seed) - 1; // 삼각 분포 -1..1
    const i = (y * img.w + x) * 4, a = grainAmp(lumaOf(img.data, i), amount) * n;
    out.data[i] = img.data[i] + a; out.data[i + 1] = img.data[i + 1] + a; out.data[i + 2] = img.data[i + 2] + a;
  }
  return out;
}

// 비네팅: 중심 1, 모서리 1-s. 중심에서 거리의 제곱으로 어두워진다.
export function vignetteFactor(x, y, w, h, s) {
  const cx = (w - 1) / 2, cy = (h - 1) / 2;
  return 1 - s * ((x - cx) ** 2 + (y - cy) ** 2) / (cx * cx + cy * cy);
}
export function vignette(img, s) {
  const out = cloneImage(img);
  if (!s) return out;
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    const f = vignetteFactor(x, y, img.w, img.h, s), i = (y * img.w + x) * 4;
    out.data[i] = Math.round(img.data[i] * f); out.data[i + 1] = Math.round(img.data[i + 1] * f); out.data[i + 2] = Math.round(img.data[i + 2] * f);
  }
  return out;
}

// 렌즈(배럴) 왜곡: 화면 점 p는 원본의 c + (p-c)(1 + k r²)/(1 + k)를 읽는다 (r: 모서리=1).
// 가장자리 내용이 안쪽으로 눌리고, 모서리는 모서리에 맞춰 빈 곳이 생기지 않는다.
export function barrelSource(x, y, w, h, k) {
  const cx = (w - 1) / 2, cy = (h - 1) / 2, dx = x - cx, dy = y - cy;
  const f = (1 + k * (dx * dx + dy * dy) / (cx * cx + cy * cy)) / (1 + k);
  return [cx + dx * f, cy + dy * f];
}
// 원본 점 s가 화면 어디에 찍히는지 (고정점 반복)
export function barrelForward(sx, sy, w, h, k) {
  const cx = (w - 1) / 2, cy = (h - 1) / 2;
  let x = sx, y = sy;
  for (let i = 0; i < 40; i++) {
    const f = (1 + k * ((x - cx) ** 2 + (y - cy) ** 2) / (cx * cx + cy * cy)) / (1 + k);
    x = cx + (sx - cx) / f; y = cy + (sy - cy) / f;
  }
  return [x, y];
}
export function barrel(img, k, bg = [0, 0, 0]) {
  const out = cloneImage(img);
  if (!k) return out;
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    const [sx, sy] = barrelSource(x, y, img.w, img.h, k), i = (y * img.w + x) * 4;
    const inside = sx >= 0 && sy >= 0 && sx <= img.w - 1 && sy <= img.h - 1;
    for (let c = 0; c < 3; c++) out.data[i + c] = inside ? sample(img, sx, sy, c) : bg[c];
  }
  return out;
}

// 가로·세로 상자 흐림 (반지름 r). 두 번 돌리면 가우스에 가깝다.
function boxBlur(a, w, h, r) {
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h), n = 2 * r + 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0;
    for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < w) s += a[y * w + xx]; }
    tmp[y * w + x] = s / n;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0;
    for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < h) s += tmp[yy * w + x]; }
    out[y * w + x] = s / n;
  }
  return out;
}

// 할레이션: 임계보다 밝은 부분을 좁게 흐린 뒤 붉은 주황(R 1, G 0.35, B 0.08)으로 더한다.
export const HALATION_TINT = [1, 0.35, 0.08];
export function halation(img, { threshold = 200, radius = 3, strength = 1 } = {}) {
  const out = cloneImage(img);
  if (!strength) return out;
  const { w, h } = img, mask = new Float32Array(w * h);
  let any = false;
  for (let i = 0; i < w * h; i++) {
    const v = Math.max(0, lumaOf(img.data, i * 4) - threshold) / (255 - threshold);
    mask[i] = v; if (v > 0) any = true;
  }
  if (!any) return out;
  const glow = boxBlur(boxBlur(mask, w, h, radius), w, h, radius);
  for (let i = 0; i < w * h; i++) {
    const a = glow[i] * strength * 255;
    for (let c = 0; c < 3; c++) out.data[i * 4 + c] = img.data[i * 4 + c] + a * HALATION_TINT[c];
  }
  return out;
}

// ---- 안티앨리어싱 계열: 작은 해상도 래스터화 (값 0..1 = 물체가 덮은 정도) ----
export const POINT = [[0.5, 0.5]];
export const MSAA4 = [[0.375, 0.125], [0.875, 0.375], [0.125, 0.625], [0.625, 0.875]]; // 회전 격자
export const SUPER = [];
for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) SUPER.push([(i + 0.5) / 8, (j + 0.5) / 8]);

// inside(x, y): 장면 좌표 (x, y)가 물체 안인가. samples: 픽셀 안 샘플 위치 목록.
// scale: 픽셀 하나가 장면 좌표 몇 칸인가 (낮은 해상도로 그릴 때 2)
export function rasterize(w, h, inside, samples, scale = 1) {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let n = 0;
    for (const [ox, oy] of samples) if (inside((x + ox) * scale, (y + oy) * scale)) n++;
    out[y * w + x] = n / samples.length;
  }
  return out;
}

// 경계 픽셀(정답이 0도 1도 아닌 곳)에서 정답과의 평균 차이
export function edgeError(img, truth) {
  let s = 0, n = 0;
  for (let i = 0; i < truth.length; i++) if (truth[i] > 0.01 && truth[i] < 0.99) { s += Math.abs(img[i] - truth[i]); n++; }
  return n ? s / n : 0;
}

// 간이 FXAA: 완성된 화면에서 주변 대비가 큰 픽셀만 골라, 경계 건너편 이웃과 섞는다.
// (진짜 FXAA의 경계 끝 탐색은 생략. 샘플을 더 찍지 않으므로 잃어버린 가는 선은 되살리지 못한다.)
export function fxaa(img, w, h, threshold = 0.1) {
  const out = new Float32Array(img);
  const at = (x, y) => img[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = at(x, y), n = at(x, y - 1), s = at(x, y + 1), e = at(x + 1, y), wv = at(x - 1, y);
    const lo = Math.min(c, n, s, e, wv), hi = Math.max(c, n, s, e, wv), range = hi - lo;
    if (range < threshold) continue;
    const horizontal = Math.abs(n + s - 2 * c) >= Math.abs(e + wv - 2 * c);
    const [a, b] = horizontal ? [n, s] : [wv, e];
    const other = Math.abs(a - c) >= Math.abs(b - c) ? a : b;
    const sub = Math.min(1, Math.abs((n + s + e + wv) / 4 - c) / range);
    out[y * w + x] = c + (other - c) * Math.min(0.5, sub * 0.75);
  }
  return out;
}

// Halton 수열 (밑 b)의 i번째 값 (i는 1부터)
export function halton(i, b) {
  let f = 1, r = 0;
  while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); }
  return r;
}
export const taaJitter = (i) => [halton(i + 1, 2), halton(i + 1, 3)];

// TAA: 매 프레임 픽셀 안 다른 자리(지터) 1샘플로 그리고, 이력과 alpha 비율로 섞는다.
// 이력 거부·재투영은 하지 않는다 → 물체가 움직이면 떠난 자리에 잔상(고스팅)이 남는다.
export function createTaa(w, h, alpha = 0.1) { return { w, h, alpha, i: 0, hist: null, cur: null }; }
export function taaStep(t, inside) {
  const cur = rasterize(t.w, t.h, inside, [taaJitter(t.i)]);
  if (!t.hist) t.hist = cur;
  else for (let k = 0; k < cur.length; k++) t.hist[k] += (cur[k] - t.hist[k]) * t.alpha;
  t.cur = cur; t.i++;
  return t.hist;
}

// 잔상 픽셀: 지금 물체가 전혀 없는 곳(정답 0)인데 값이 thr 이상 남은 픽셀 수
export function ghostCount(img, truth, thr = 0.15) {
  let n = 0;
  for (let i = 0; i < truth.length; i++) if (truth[i] === 0 && img[i] >= thr) n++;
  return n;
}

// 낮은 해상도 화면을 가로세로 2배로 늘린다 (가까운 픽셀 복사)
export function upscale2x(low, lw, lh) {
  const w = lw * 2, out = new Float32Array(w * lh * 2);
  for (let y = 0; y < lh * 2; y++) for (let x = 0; x < w; x++) out[y * w + x] = low[(y >> 1) * lw + (x >> 1)];
  return out;
}

// TAAU: 가로세로 절반 해상도로 그리되, 프레임마다 지터를 4자리 중 하나로 옮긴다.
// 지터 자리는 큰 화면 픽셀 하나의 중심과 같아서, 그 픽셀에 결과를 써 넣는다. 4프레임이면 큰 화면이 다 찬다.
export const TAAU_JITTER = [[0.25, 0.25], [0.75, 0.75], [0.75, 0.25], [0.25, 0.75]];
export function createTaau(w, h) { return { w, h, lw: w / 2, lh: h / 2, i: 0, hist: null, filled: null, rendered: 0 }; }
export function taauStep(u, inside) {
  const [ox, oy] = TAAU_JITTER[u.i % 4];
  const low = rasterize(u.lw, u.lh, inside, [[ox, oy]], 2);
  if (!u.hist) { u.hist = upscale2x(low, u.lw, u.lh); u.filled = new Uint8Array(u.w * u.h); }
  const dx = ox > 0.5 ? 1 : 0, dy = oy > 0.5 ? 1 : 0;
  for (let y = 0; y < u.lh; y++) for (let x = 0; x < u.lw; x++) {
    const k = (2 * y + dy) * u.w + 2 * x + dx;
    u.hist[k] = low[y * u.lw + x]; u.filled[k] = 1;
  }
  u.rendered = u.lw * u.lh; u.i++;
  return u.hist;
}

// 깜빡임: 연속한 두 프레임 사이 밝기가 thr(기본 0.5) 이상 튄 픽셀 수
export function flickerCount(prev, cur, thr = 0.5) {
  let n = 0;
  for (let i = 0; i < cur.length; i++) if (Math.abs(cur[i] - prev[i]) >= thr) n++;
  return n;
}
