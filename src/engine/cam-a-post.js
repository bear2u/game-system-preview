// 카메라 후처리(cam-a) 데모가 함께 쓰는 도우미 (공용 엔진은 건드리지 않는다).
// 장면을 오프스크린 캔버스에 그리고 → getImageData로 선형 실수 버퍼를 만들고 → 픽셀 후처리 →
// 다시 오프스크린에 putImageData 한 뒤 drawImage로 패널에 옮긴다(putImageData는 패널 이동을 무시하므로).
// 캔버스는 draw 안에서만 만든다(simulate.mjs는 Node에서 update만 돌린다).
import * as D from './draw.js';
import { srgbToLinear, linearToSrgb, aces, clamp01 } from '../core/cam-a.js';

const S2L = Float32Array.from({ length: 256 }, (_, i) => srgbToLinear(i / 255));
const L2S_N = 4096;
const L2S = Uint8ClampedArray.from({ length: L2S_N + 1 }, (_, i) => Math.round(linearToSrgb(i / L2S_N) * 255));
export const toByte = (v) => L2S[Math.round(clamp01(v) * L2S_N)];
export const byteToLinear = (b) => S2L[b];

const pool = new Map();
// key마다 오프스크린 캔버스 하나 (패널마다 다른 key를 쓴다)
export function surface(key, w = 320, h = 180) {
  let s = pool.get(key);
  if (!s || s.w !== w || s.h !== h) {
    const cv = new OffscreenCanvas(w, h);
    s = { cv, ctx: cv.getContext('2d', { willReadFrequently: true }), w, h };
    pool.set(key, s);
  }
  return s;
}

// 캔버스 → 선형 RGB 실수(3채널). alpha=true면 알파를 곱한 RGBA(4채널, 레이어 합성용).
export function readLinear(s, alpha = false) {
  const d = s.ctx.getImageData(0, 0, s.w, s.h).data;
  const n = s.w * s.h, ch = alpha ? 4 : 3;
  const out = new Float32Array(n * ch);
  for (let i = 0; i < n; i++) {
    const a = alpha ? d[i * 4 + 3] / 255 : 1;
    out[i * ch] = S2L[d[i * 4]] * a; out[i * ch + 1] = S2L[d[i * 4 + 1]] * a; out[i * ch + 2] = S2L[d[i * 4 + 2]] * a;
    if (alpha) out[i * ch + 3] = a;
  }
  return out;
}

// RGBA(알파 곱해짐) 레이어를 RGB 버퍼 위에 덮는다.
export function over(dst, layer) {
  for (let i = 0, j = 0; i < dst.length; i += 3, j += 4) {
    const k = 1 - layer[j + 3];
    dst[i] = dst[i] * k + layer[j]; dst[i + 1] = dst[i + 1] * k + layer[j + 1]; dst[i + 2] = dst[i + 2] * k + layer[j + 2];
  }
  return dst;
}

// 3채널 버퍼를 가로세로 절반으로 (2×2 평균). 매 프레임 화면 전체가 바뀌는 데모의 GIF 용량을 줄인다.
export function half(buf, w, h) {
  const W = w >> 1, H = h >> 1, out = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) {
    const a = ((2 * y) * w + 2 * x) * 3 + c, b = a + w * 3;
    out[(y * W + x) * 3 + c] = (buf[a] + buf[a + 3] + buf[b] + buf[b + 3]) / 4;
  }
  return out;
}

export const luminanceOf = (buf) => {
  const n = buf.length / 3, out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = 0.2126 * buf[i * 3] + 0.7152 * buf[i * 3 + 1] + 0.0722 * buf[i * 3 + 2];
  return out;
};

// 선형 RGB 실수 버퍼를 화면에 낸다. tone: 'clamp' | 'aces' | 함수(v)->0..1. 결과 바이트 배열도 돌려준다.
export function present(ctx, key, buf, w, h, { exposure = 1, tone = 'clamp', dx = 0, dy = 0, scale = 1 } = {}) {
  const s = surface(`present-${key}`, w, h);
  const img = s.ctx.createImageData(w, h);
  const d = img.data;
  const f = tone === 'aces' ? aces : typeof tone === 'function' ? tone : clamp01;
  for (let i = 0, n = w * h; i < n; i++) {
    d[i * 4] = toByte(f(buf[i * 3] * exposure));
    d[i * 4 + 1] = toByte(f(buf[i * 3 + 1] * exposure));
    d[i * 4 + 2] = toByte(f(buf[i * 3 + 2] * exposure));
    d[i * 4 + 3] = 255;
  }
  s.ctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(s.cv, dx, dy, w * scale, h * scale);
  ctx.imageSmoothingEnabled = true;
  return d;
}

// 바이트 RGBA를 그대로 낸다(그레이딩처럼 화면값에서 처리할 때).
export function presentBytes(ctx, key, bytes, w, h) {
  const s = surface(`bytes-${key}`, w, h);
  s.ctx.putImageData(new ImageData(bytes, w, h), 0, 0);
  ctx.drawImage(s.cv, 0, 0);
}

// ---- 장면 그리기 조각 ----
export function sky(c, w, h, top, bottom, y1 = h) {
  const g = c.createLinearGradient(0, 0, 0, y1);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  c.fillStyle = g; c.fillRect(0, 0, w, h);
}

export function hills(c, w, y, color, amp = 8, freq = 0.03, phase = 0, h = 180) {
  c.fillStyle = color;
  c.beginPath(); c.moveTo(0, h);
  for (let x = 0; x <= w; x += 8) c.lineTo(x, y + Math.sin(x * freq + phase) * amp);
  c.lineTo(w, h); c.closePath(); c.fill();
}

export function ground(c, w, y, h = 180, top = D.C.grass, body = D.C.dirt) {
  c.fillStyle = body; c.fillRect(0, y, w, h - y);
  c.fillStyle = D.C.dirtDark;
  for (let x = 6; x < w - 4; x += 14) c.fillRect(x, y + 12 + ((x / 14) % 2) * 8, 4, 3);
  c.fillStyle = top; c.fillRect(0, y, w, 6);
  c.fillStyle = D.C.grassLight; c.fillRect(0, y, w, 2);
}

// ---- 글자 ----
export function tag(ctx, str, y = 172, pw = 320) {
  D.text(ctx, str, pw - 6, y, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.72)', align: 'right' });
}
export function card(ctx, str, x, y, color = 'rgba(27,31,39,0.8)', align = 'left', size = 9) {
  D.text(ctx, str, x, y, { size, color: D.C.white, bg: color, align });
}
export function arrow(ctx, x0, y0, x1, y1, color, width = 2) {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  const a = Math.atan2(y1 - y0, x1 - x0);
  ctx.beginPath(); ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - Math.cos(a - 0.5) * 6, y1 - Math.sin(a - 0.5) * 6);
  ctx.lineTo(x1 - Math.cos(a + 0.5) * 6, y1 - Math.sin(a + 0.5) * 6);
  ctx.fill(); ctx.lineWidth = 1;
}
export const rgbStr = (r, g, b) => `(${r}, ${g}, ${b})`;
export const hex = (r, g, b) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
