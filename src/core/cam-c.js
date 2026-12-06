// 카메라(cam-c): 시간 누적(고스팅·디스오클루전·모션 벡터), 디노이징, 스펙큘러 앨리어싱,
// 밉 매핑·이방성 필터링, 시간적 안정성, 블루 노이즈 디더. 모두 작은 버퍼(0~1 실수)로 계산한다.

// 프레임: rgb(칸마다 3개), id(물체 번호)
export function makeFrame(w, h) {
  return { w, h, rgb: new Float32Array(w * h * 3), id: new Uint8Array(w * h) };
}
export function setColor(f, x, y, c) {
  const i = (y * f.w + x) * 3;
  f.rgb[i] = c[0]; f.rgb[i + 1] = c[1]; f.rgb[i + 2] = c[2];
}
export function getColor(f, x, y) {
  const i = (y * f.w + x) * 3;
  return [f.rgb[i], f.rgb[i + 1], f.rgb[i + 2]];
}

// 첫 프레임으로 히스토리를 연다 (모든 칸 표본 1개)
export function startHistory(cur) {
  return { w: cur.w, h: cur.h, rgb: Float32Array.from(cur.rgb), id: Uint8Array.from(cur.id), age: new Uint16Array(cur.w * cur.h).fill(1), revealed: new Uint8Array(cur.w * cur.h) };
}

// movingId 물체만 (dx, dy)만큼 움직였다는 모션 벡터
export const uniformMotion = (dx, dy, movingId) => (x, y, id) => (id === movingId ? [dx, dy] : [0, 0]);

// 히스토리와 현재 프레임을 섞는다.
// useMv: 모션 벡터로 이전 위치에서 히스토리를 가져옴. 아니면 같은 칸.
// reject: 가져온 히스토리 칸의 물체 id가 지금 칸과 다르면 버린다(디스오클루전 감지). 버린 칸은 revealed=1.
// fill: 버린 칸은 이웃(반경 fill)의 같은 id 히스토리로 채우고 표본 fillAge개짜리로 친다. 0이면 지금 표본 1개로 다시 시작.
export function temporalStep(hist, cur, { alpha = 0.1, mv = null, useMv = false, reject = false, fill = 0, fillAge = 8 } = {}) {
  const { w, h } = cur;
  const out = { w, h, rgb: new Float32Array(w * h * 3), id: Uint8Array.from(cur.id), age: new Uint16Array(w * h), revealed: new Uint8Array(w * h) };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x;
    let sx = x, sy = y;
    if (useMv && mv) { const [dx, dy] = mv(x, y, cur.id[p]); sx = x - dx; sy = y - dy; }
    const inside = sx >= 0 && sy >= 0 && sx < w && sy < h;
    let prev = null, prevAge = 0;
    if (inside) {
      const s = sy * w + sx;
      prev = [hist.rgb[s * 3], hist.rgb[s * 3 + 1], hist.rgb[s * 3 + 2]];
      prevAge = hist.age[s];
      if (reject && hist.id[s] !== cur.id[p]) {
        out.revealed[p] = 1;
        const nb = fill > 0 ? neighborHistory(hist, sx, sy, cur.id[p], fill) : null;
        prev = nb ? nb.rgb : null;
        prevAge = nb ? Math.min(fillAge, nb.samples) : 0;
      }
    }
    const age = prev ? prevAge + 1 : 1;
    const a = Math.max(alpha, 1 / age);
    for (let c = 0; c < 3; c++) {
      const v = cur.rgb[p * 3 + c];
      out.rgb[p * 3 + c] = prev ? prev[c] + (v - prev[c]) * a : v;
    }
    out.age[p] = Math.min(age, 999);
  }
  return out;
}

// 버린 칸을 채울 히스토리: 이전 히스토리에서 (sx, sy) 둘레 반경 r 안의 id가 같은 칸을 표본 수로 가중 평균.
function neighborHistory(hist, sx, sy, id, r) {
  const sum = [0, 0, 0];
  let wsum = 0;
  for (let j = Math.max(0, sy - r); j <= Math.min(hist.h - 1, sy + r); j++) for (let i = Math.max(0, sx - r); i <= Math.min(hist.w - 1, sx + r); i++) {
    const q = j * hist.w + i;
    if (hist.id[q] !== id) continue;
    const wt = hist.age[q];
    for (let c = 0; c < 3; c++) sum[c] += hist.rgb[q * 3 + c] * wt;
    wsum += wt;
  }
  return wsum ? { rgb: sum.map((v) => v / wsum), samples: wsum } : null;
}

// (x, y, 프레임, 씨앗) → 0~1. 소비 순서와 무관한 결정론적 노이즈
export function hash01(x, y, f = 0, seed = 1) {
  let t = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(f | 0, 2246822519) + Math.imul(seed | 0, 3266489917)) >>> 0;
  t = Math.imul(t ^ (t >>> 13), 1274126177) >>> 0;
  t = (t ^ (t >>> 16)) >>> 0;
  return t / 4294967296;
}

// mask(p)가 참인 칸들의 평균 채널 오차
export function meanError(a, truth, mask = () => true) {
  let s = 0, n = 0;
  for (let p = 0; p < truth.w * truth.h; p++) {
    if (!mask(p)) continue;
    for (let c = 0; c < 3; c++) s += Math.abs(a.rgb[p * 3 + c] - truth.rgb[p * 3 + c]);
    n += 3;
  }
  return n ? s / n : 0;
}

// 정답과 채널 차이가 thr를 넘는 칸 수
export function countWrong(a, truth, thr) {
  let n = 0;
  for (let p = 0; p < truth.w * truth.h; p++) {
    let d = 0;
    for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(a.rgb[p * 3 + c] - truth.rgb[p * 3 + c]));
    if (d > thr) n++;
  }
  return n;
}

// ---- 디노이징: à-trous(구멍 뚫린) 웨이블릿 필터 ----
const B3 = [1 / 16, 1 / 4, 3 / 8, 1 / 4, 1 / 16];

// 5x5 탭을 step칸 간격으로 벌려 한 번 흐린다. edgeStop이면 물체 id가 다른 탭은 쓰지 않는다(가장자리 보존).
export function atrousPass(img, step, { edgeStop = true } = {}) {
  const { w, h } = img;
  const out = { w, h, rgb: new Float32Array(w * h * 3), id: img.id, step };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x;
    const sum = [0, 0, 0];
    let wsum = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const qx = x + i * step, qy = y + j * step;
      if (qx < 0 || qy < 0 || qx >= w || qy >= h) continue;
      const q = qy * w + qx;
      if (edgeStop && img.id[q] !== img.id[p]) continue;
      const wt = B3[i + 2] * B3[j + 2];
      for (let c = 0; c < 3; c++) sum[c] += img.rgb[q * 3 + c] * wt;
      wsum += wt;
    }
    for (let c = 0; c < 3; c++) out.rgb[p * 3 + c] = sum[c] / wsum;
  }
  return out;
}

// passes번 반복하며 간격을 1, 2, 4, 8...로 두 배씩 늘린다. 패스마다 결과를 돌려준다.
export function atrous(img, passes, opts = {}) {
  const res = [];
  let cur = img;
  for (let k = 0; k < passes; k++) { cur = atrousPass(cur, 1 << k, opts); res.push(cur); }
  return res;
}

// ---- 스펙큘러 앨리어싱: 픽셀보다 촘촘한 법선 변화 ----
// 표면 위치 u의 법선 기울기(라디안): 진폭 A, 파장 lambda칸의 울퉁불퉁
export const bumpAngle = (u, A, lambda) => A * Math.sin((2 * Math.PI * u) / lambda);
// 반사 하이라이트: 법선이 하프 벡터 방향(thetaH)에 가까울수록 밝고, n이 클수록 좁고 날카롭다
export const specPoint = (theta, thetaH, n) => Math.max(0, Math.cos(theta - thetaH)) ** n;

// 픽셀 한 칸(u-0.5 ~ u+0.5) 안 법선 기울기의 평균과 분산
export function footprintStats(u, A, lambda, samples = 16) {
  let m = 0, m2 = 0;
  for (let i = 0; i < samples; i++) {
    const t = bumpAngle(u - 0.5 + (i + 0.5) / samples, A, lambda);
    m += t; m2 += t * t;
  }
  m /= samples; m2 /= samples;
  return { mean: m, variance: Math.max(0, m2 - m * m) };
}

// 법선 분산만큼 하이라이트를 넓힌다(Toksvig 방식): n' = n / (1 + n·σ²), 밝기는 √(n'/n)로 낮춘다.
export function specWidened(mean, variance, thetaH, n) {
  const n2 = n / (1 + n * variance);
  return specPoint(mean, thetaH, n2) * Math.sqrt(n2 / n);
}

// mode: point(픽셀 가운데 한 점) | toksvig(분산으로 넓힘) | reference(64점 평균 = 정답)
export function specPixel(u, A, lambda, thetaH, n, mode = 'point') {
  if (mode === 'point') return specPoint(bumpAngle(u, A, lambda), thetaH, n);
  if (mode === 'toksvig') {
    const { mean, variance } = footprintStats(u, A, lambda);
    return specWidened(mean, variance, thetaH, n);
  }
  let s = 0;
  for (let i = 0; i < 64; i++) s += specPoint(bumpAngle(u - 0.5 + (i + 0.5) / 64, A, lambda), thetaH, n);
  return s / 64;
}

// ---- 밉 매핑 ----
// 정사각 텍스처 (u, v는 정수 텍셀) → { size, data }
export function makeTexture(size, fn) {
  const data = new Float32Array(size * size);
  for (let v = 0; v < size; v++) for (let u = 0; u < size; u++) data[v * size + u] = fn(u, v);
  return { size, data };
}

// 밉 체인: 레벨마다 2x2 텍셀 평균으로 반씩 줄여 1x1까지
export function buildMips(tex) {
  const levels = [tex];
  while (levels.at(-1).size > 1) {
    const src = levels.at(-1), n = src.size / 2;
    const data = new Float32Array(n * n);
    for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) {
      const i = 2 * v * src.size + 2 * u;
      data[v * n + u] = (src.data[i] + src.data[i + 1] + src.data[i + src.size] + src.data[i + src.size + 1]) / 4;
    }
    levels.push({ size: n, data });
  }
  return levels;
}

// 화면 한 칸이 덮는 텍셀 수(footprint) → 밉 레벨. 확대(1 이하)면 0.
export const mipLevel = (footprint) => Math.max(0, Math.log2(Math.max(1, footprint)));

// 레벨 L에서 (s, t)(레벨 0 텍셀 좌표)를 쌍선형으로 읽는다 (바둑판처럼 반복)
function bilinear(mips, L, s, t) {
  const m = mips[L], n = m.size, k = 2 ** L;
  const x = s / k - 0.5, y = t / k - 0.5;
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const at = (i, j) => m.data[(((j % n) + n) % n) * n + (((i % n) + n) % n)];
  return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
}
// 두 레벨 사이를 섞는다 (삼선형)
export function trilinear(mips, lod, s, t) {
  const L = Math.min(mips.length - 1, lod);
  const l0 = Math.floor(L), l1 = Math.min(mips.length - 1, l0 + 1), f = L - l0;
  const a = bilinear(mips, l0, s, t);
  return f > 0 ? a + (bilinear(mips, l1, s, t) - a) * f : a;
}
const nearest = (m, s, t) => {
  const n = m.size;
  return m.data[(((Math.floor(t) % n) + n) % n) * n + (((Math.floor(s) % n) + n) % n)];
};

// 원근 바닥의 화면 칸 (x, y) → 텍셀 좌표와 칸이 덮는 텍셀 수(가로 ds, 세로 dt)
export function floorFootprint(x, y, { w, horizon, f, h, T, camX = 0, camZ = 0 }, ox = 0.5, oy = 0.5) {
  const dy = y + oy - horizon;
  const z = (h * f) / dy;
  return { s: ((x + ox - w / 2) * z / f + camX) * T, t: (z + camZ) * T, ds: (z / f) * T, dt: (z / dy) * T };
}

// mode: none(원본 텍셀 한 점) | mip(등방 밉: 긴 쪽으로 레벨 선택) | aniso(짧은 쪽 레벨 + 긴 쪽으로 여러 번 읽기) | reference(칸 안 4x32점 평균)
export function floorPixel(mips, x, y, view, mode = 'mip', maxAniso = 16) {
  const fp = floorFootprint(x, y, view);
  if (mode === 'none') return nearest(mips[0], fp.s, fp.t);
  if (mode === 'mip') return trilinear(mips, mipLevel(Math.max(fp.ds, fp.dt)), fp.s, fp.t);
  if (mode === 'aniso') {
    const major = Math.max(fp.ds, fp.dt), minor = Math.max(1e-6, Math.min(fp.ds, fp.dt));
    const n = Math.min(maxAniso, Math.ceil(major / minor));
    const lod = mipLevel(major / n);
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const o = (i + 0.5) / n - 0.5;
      sum += fp.dt >= fp.ds ? trilinear(mips, lod, fp.s, fp.t + o * fp.dt) : trilinear(mips, lod, fp.s + o * fp.ds, fp.t);
    }
    return sum / n;
  }
  let sum = 0;
  for (let j = 0; j < 32; j++) for (let i = 0; i < 4; i++) {
    const q = floorFootprint(x, y, view, (i + 0.5) / 4, (j + 0.5) / 32);
    sum += nearest(mips[0], q.s, q.t);
  }
  return sum / 128;
}

// ---- 시간적 안정성: 표본 몇 개로 계산한 부드러운 그림자 ----
// 선분 (ax,ay)-(bx,by)가 상자를 지나는지 (슬랩 검사)
function segmentHitsBox(ax, ay, bx, by, { x0, x1, y0, y1 }) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dy = by - ay;
  for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dy, ay - y0], [dy, y1 - ay]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
    if (t0 > t1) return false;
  }
  return true;
}

// 막대 조명 위 k개 점 중 상자에 가리지 않고 보이는 비율. 점 위치는 칸마다 다른 시작 위상 + 프레임마다 황금비만큼 이동.
export function softShadow(px, py, frame, { light, box, k = 4, seed = 9 }) {
  const start = hash01(px, py, 0, seed);
  let vis = 0;
  for (let i = 0; i < k; i++) {
    const u = (start + (frame * k + i) * 0.6180339887) % 1;
    const lx = light.x0 + u * (light.x1 - light.x0);
    if (!segmentHitsBox(px + 0.5, py + 0.5, lx, light.y, box)) vis++;
  }
  return vis / k;
}

// ---- 블루 노이즈 / 디더링 ----
// void-and-cluster로 n x n 블루 노이즈 순위표(0..n²-1)를 만든다. 점들이 서로 고르게 떨어지도록
// "가장 몰린 점"을 빼고 "가장 빈 곳"에 넣기를 반복한 뒤, 빼는 순서/넣는 순서로 순위를 매긴다.
export function blueNoise(n = 16, seed = 1, sigma = 1.5) {
  const N = n * n;
  const ker = new Float64Array(N);
  for (let dy = 0; dy < n; dy++) for (let dx = 0; dx < n; dx++) {
    const ax = Math.min(dx, n - dx), ay = Math.min(dy, n - dy);
    ker[dy * n + dx] = Math.exp(-(ax * ax + ay * ay) / (2 * sigma * sigma));
  }
  const toggle = (bits, energy, p, on) => {
    bits[p] = on ? 1 : 0;
    const px = p % n, py = (p / n) | 0, sgn = on ? 1 : -1;
    for (let q = 0; q < N; q++) energy[q] += sgn * ker[(((q / n) | 0) - py + n) % n * n + ((q % n) - px + n) % n];
  };
  const pick = (bits, energy, want, best) => {
    let bi = -1;
    for (let p = 0; p < N; p++) if (bits[p] === want && (bi < 0 || (best === 'max' ? energy[p] > energy[bi] : energy[p] < energy[bi]))) bi = p;
    return bi;
  };
  // 처음: 무작위 10%
  const ones = Math.floor(N * 0.1);
  let bits = new Uint8Array(N), energy = new Float64Array(N);
  const order = Array.from({ length: N }, (_, p) => p).sort((a, b) => hash01(a % n, (a / n) | 0, 0, seed) - hash01(b % n, (b / n) | 0, 0, seed));
  for (let i = 0; i < ones; i++) toggle(bits, energy, order[i], true);
  for (let it = 0; it < 4 * N; it++) {
    const c = pick(bits, energy, 1, 'max');
    toggle(bits, energy, c, false);
    const v = pick(bits, energy, 0, 'min');
    toggle(bits, energy, v, true);
    if (v === c) break;
  }
  const protoBits = Uint8Array.from(bits), protoEnergy = Float64Array.from(energy);
  const rank = new Int32Array(N);
  for (let k = ones; k > 0;) { const c = pick(bits, energy, 1, 'max'); toggle(bits, energy, c, false); rank[c] = --k; }
  bits = protoBits; energy = protoEnergy;
  for (let k = ones; k < N;) { const v = pick(bits, energy, 0, 'min'); toggle(bits, energy, v, true); rank[v] = k++; }
  return rank;
}

// 0~1 값을 4단계(0, 1/3, 2/3, 1)로 줄인다. 반올림 문턱을 칸마다 흔든다.
// mode: none(문턱 0.5 고정 → 띠) | white(백색 잡음 문턱) | blue(블루 노이즈 순위표 문턱)
export function dither(v, x, y, mode, matrix = null, levels = 3) {
  let t = 0.5;
  if (mode === 'white') t = hash01(x, y, 0, 17);
  else if (mode === 'blue') {
    const n = Math.round(Math.sqrt(matrix.length));
    t = (matrix[(y % n) * n + (x % n)] + 0.5) / matrix.length;
  }
  return Math.max(0, Math.min(levels, Math.floor(v * levels + t))) / levels;
}
