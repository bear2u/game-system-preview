// light-c 단위 데모가 같이 쓰는 그리기 도우미 (공용 엔진과 다른 단위 파일은 건드리지 않는다).
import * as D from './draw.js';

// 오른쪽 아래 작은 표시 (시뮬레이션/개념). 패널 폭 기준 오른쪽 정렬.
export function tag(ctx, str, y = 172, pw = D.PANEL_W) {
  D.text(ctx, str, pw - 6, y, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.72)', align: 'right' });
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

// 0~1 값을 levels 단계로 계단화 (GIF 디더를 줄인다)
export const step = (v, levels = 8) => Math.round(Math.max(0, Math.min(1, v)) * levels) / levels;

// 두 색 [r,g,b] 사이를 t로 섞은 css 색
export function mix(a, b, t) {
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;
}

export const css = (c) => `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;

// 작은 픽셀 그림(w×h, colorAt(x, y) -> [r,g,b] 0~255)을 key로 캐시. draw에서만 부른다(캔버스 필요).
const cache = new Map();
export function pixelImage(key, w, h, colorAt) {
  if (cache.has(key)) return cache.get(key);
  const cv = new OffscreenCanvas(w, h);
  const c = cv.getContext('2d');
  const img = c.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const col = colorAt(x, y);
    const i = (y * w + x) * 4;
    if (!col) { img.data[i + 3] = 0; continue; }
    img.data[i] = col[0]; img.data[i + 1] = col[1]; img.data[i + 2] = col[2]; img.data[i + 3] = col[3] ?? 255;
  }
  c.putImageData(img, 0, 0);
  cache.set(key, cv);
  return cv;
}

export function blit(ctx, cv, x, y, scale) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cv, x, y, cv.width * scale, cv.height * scale);
  ctx.imageSmoothingEnabled = true;
}

// 스프라이트를 색 [r,g,b](0~1, 곱하기)로 물들여 그린다
const tintCv = new Map();
export function tintedSprite(ctx, img, cx, feetY, height, rgb, o = {}) {
  const key = img.src || 'img';
  let cv = tintCv.get(key);
  if (!cv) { cv = new OffscreenCanvas(img.width, img.height); tintCv.set(key, cv); }
  const c = cv.getContext('2d');
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, cv.width, cv.height);
  c.drawImage(img, 0, 0);
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = css(rgb.map((v) => Math.min(1, v) * 255));
  c.fillRect(0, 0, cv.width, cv.height);
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(img, 0, 0);
  c.globalCompositeOperation = 'source-over';
  D.sprite(ctx, cv, cx, feetY, height, o);
}
