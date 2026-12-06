// 카메라 후처리(cam-a) 계산. 캔버스 없이 숫자와 배열만 다룬다.

export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

// ACES 필름 곡선 근사 (Krzysztof Narkowicz 2015 식에 입력 0.6배를 곱한 형태). 입력은 노출을 곱한 선형 HDR 값.
// 약 12에서 1에 닿고 그 위는 1로 잘린다.
export function aces(v) {
  const x = v * 0.6;
  return clamp01((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14));
}

// sRGB 화면값(0~1) ↔ 선형 광량
export const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const linearToSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
export const luminance = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

// 노출/눈 적응: 화면 밝기의 로그 평균(기하 평균)을 재고, 중간 회색(0.18)이 되도록 노출(EV)을 정한다.
export function logAverage(lums) {
  let s = 0;
  for (const l of lums) s += Math.log(1e-4 + l);
  return Math.exp(s / lums.length);
}
export const targetEv = (avg, key = 0.18) => Math.log2(key / avg);
// 지수 감쇠로 목표 EV를 따라간다. tau(초)가 클수록 느리게 적응한다.
export const adaptEv = (ev, target, dt, tau) => ev + (target - ev) * (1 - Math.exp(-dt / tau));

// 컬러 그레이딩/LUT: 보정 함수 fn(r,g,b)->[r,g,b]를 size³ 격자점에서만 계산해 표에 담는다.
export function makeLut(size, fn) {
  const data = new Float32Array(size * size * size * 3);
  for (let b = 0; b < size; b++) for (let g = 0; g < size; g++) for (let r = 0; r < size; r++) {
    const o = fn(r / (size - 1), g / (size - 1), b / (size - 1));
    const i = ((b * size + g) * size + r) * 3;
    data[i] = o[0]; data[i + 1] = o[1]; data[i + 2] = o[2];
  }
  return { size, data };
}

// 표에서 색을 읽는다: 둘러싼 격자점 8개를 삼선형 보간.
export function sampleLut({ size, data }, r, g, b) {
  const n = size - 1;
  const p = [clamp01(r) * n, clamp01(g) * n, clamp01(b) * n];
  const i0 = p.map((v) => Math.min(Math.floor(v), n - 1));
  const f = p.map((v, k) => v - i0[k]);
  const out = [0, 0, 0];
  for (let corner = 0; corner < 8; corner++) {
    const d = [corner & 1, (corner >> 1) & 1, (corner >> 2) & 1];
    const w = d.reduce((acc, dk, k) => acc * (dk ? f[k] : 1 - f[k]), 1);
    if (w === 0) continue;
    const idx = (((i0[2] + d[2]) * size + i0[1] + d[1]) * size + i0[0] + d[0]) * 3;
    out[0] += w * data[idx]; out[1] += w * data[idx + 1]; out[2] += w * data[idx + 2];
  }
  return out;
}

// 화이트 밸런스: 흰색 기준 패치(white)의 채널 비를 초록 기준으로 되돌리는 게인.
export const whiteBalanceGains = (white) => [white[1] / white[0], 1, white[1] / white[2]];
export const applyGains = (c, gains) => c.map((v, i) => v * gains[i]);

// 물리 카메라: 조리개 N(f값), 셔터 t(초), 감도 ISO로 EV100을 정하고 장면 광량에 곱할 노출 배수를 얻는다.
export const ev100 = (N, t, iso) => Math.log2((N * N) / t * (100 / iso));
export const exposureFromEv100 = (ev) => 1 / (1.2 * 2 ** ev);

// 피사계 심도: 흐림 원(CoC) 반경. k는 초점거리²·화면 배율을 묶은 상수, N은 f값.
export const cocRadius = (depth, focus, N, k) => (k / N) * Math.abs(1 / focus - 1 / depth);

// 원판(디스크) 흐림: 반경 r 원 안 픽셀을 같은 무게로 평균한다(가장자리는 끝 픽셀 반복).
// 행마다 누적합을 써서 픽셀당 (2r+1)번만 더한다. src는 ch개 채널이 섞인 Float32Array.
export function diskBlur(src, w, h, ch, r) {
  if (r < 0.5) return Float32Array.from(src);
  const R = Math.floor(r);
  const spans = [];
  let taps = 0;
  for (let dy = -R; dy <= R; dy++) { const hw = Math.floor(Math.sqrt(r * r - dy * dy)); spans.push([dy, hw]); taps += 2 * hw + 1; }
  const out = new Float32Array(src.length);
  const pre = new Float64Array((w + 1) * h * ch); // pre[(y*(w+1)+x)*ch+c] = 행 y의 0..x-1 합
  for (let y = 0; y < h; y++) for (let c = 0; c < ch; c++) {
    let s = 0;
    for (let x = 0; x < w; x++) { pre[(y * (w + 1) + x) * ch + c] = s; s += src[(y * w + x) * ch + c]; }
    pre[(y * (w + 1) + w) * ch + c] = s;
  }
  const rowSum = (y, a, b, c) => {
    const base = y * (w + 1);
    let s = pre[(base + Math.min(b, w - 1) + 1) * ch + c] - pre[(base + Math.max(a, 0)) * ch + c];
    if (a < 0) s += -a * src[(y * w) * ch + c];
    if (b > w - 1) s += (b - w + 1) * src[(y * w + w - 1) * ch + c];
    return s;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < ch; c++) {
    let s = 0;
    for (const [dy, hw] of spans) s += rowSum(Math.min(h - 1, Math.max(0, y + dy)), x - hw, x + hw, c);
    out[(y * w + x) * ch + c] = s / taps;
  }
  return out;
}

// 모션 블러: 셔터가 열린 시간(프레임 단위 shutter) 안에서 n개의 서브프레임 시각(가운데 0 기준).
export const shutterTimes = (n, shutter) => Array.from({ length: n }, (_, i) => ((i + 0.5) / n - 0.5) * shutter);
// 같은 길이의 버퍼 여러 장을 평균한다(누적 버퍼).
export function accumulate(bufs) {
  const out = new Float32Array(bufs[0].length);
  for (const b of bufs) for (let i = 0; i < out.length; i++) out[i] += b[i];
  for (let i = 0; i < out.length; i++) out[i] /= bufs.length;
  return out;
}

// 블룸: 휘도가 문턱을 넘는 만큼만 남긴다(색 비율 유지). buf는 RGB 3채널.
export function brightPass(buf, threshold) {
  const out = new Float32Array(buf.length);
  for (let i = 0; i < buf.length; i += 3) {
    const L = luminance(buf[i], buf[i + 1], buf[i + 2]);
    if (L <= threshold) continue;
    const f = (L - threshold) / L;
    out[i] = buf[i] * f; out[i + 1] = buf[i + 1] * f; out[i + 2] = buf[i + 2] * f;
  }
  return out;
}

// 분리형 상자 흐림(가로 → 세로), 가장자리는 끝 픽셀 반복. rx/ry로 방향별 반경을 따로 줄 수 있다(글레어 줄무늬).
export function boxBlur(src, w, h, ch, rx, ry = rx) {
  const pass = (a, horiz, r) => {
    if (r < 1) return a;
    const out = new Float32Array(a.length);
    const n = horiz ? w : h, m = horiz ? h : w, k = 2 * r + 1;
    const idx = (i, j) => ((horiz ? j * w + i : i * w + j) * ch);
    for (let j = 0; j < m; j++) for (let c = 0; c < ch; c++) {
      let s = 0;
      for (let t = -r; t <= r; t++) s += a[idx(Math.min(n - 1, Math.max(0, t)), j) + c];
      for (let i = 0; i < n; i++) {
        out[idx(i, j) + c] = s / k;
        s += a[idx(Math.min(n - 1, i + r + 1), j) + c] - a[idx(Math.max(0, i - r), j) + c];
      }
    }
    return out;
  };
  return pass(pass(src, true, rx), false, ry);
}

// 블룸 = 원본 + intensity × 흐림²(밝은 부분). 상자 흐림을 두 번 겹쳐 가우시안에 가깝게 한다.
export function bloom(buf, w, h, { threshold = 1, radius = 4, intensity = 1 } = {}) {
  const glow = boxBlur(boxBlur(brightPass(buf, threshold), w, h, 3, radius), w, h, 3, radius);
  const out = new Float32Array(buf.length);
  for (let i = 0; i < buf.length; i++) out[i] = buf[i] + intensity * glow[i];
  return out;
}

// 렌즈 플레어: 휘도 문턱을 넘는 픽셀의 무게중심과 개수(가려지면 줄어든다).
export function findBrightSource(lum, w, h, threshold) {
  let sx = 0, sy = 0, count = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (lum[y * w + x] > threshold) { sx += x; sy += y; count++; }
  return count ? { x: sx / count, y: sy / count, count } : { x: 0, y: 0, count: 0 };
}
// 고스트 위치 = 중심 + (광원 − 중심) × k. k<0이면 중심 너머 반대편.
export const flareGhosts = (light, center, scales) =>
  scales.map((k) => ({ k, x: center.x + (light.x - center.x) * k, y: center.y + (light.y - center.y) * k }));
