// 하늘·공기·물 단위(sky) 데모가 함께 쓰는 그리기 도우미 (공용 엔진은 건드리지 않는다).
import * as D from './draw.js';

// 오른쪽 아래 작은 표시 (시뮬레이션/개념). 패널 폭 기준으로 오른쪽 정렬.
export function tag(ctx, str, y = 172, pw = 320) {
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

export const rgb = (c) => `rgb(${c.map((v) => Math.round(Math.max(0, Math.min(255, v)))).join(',')})`;
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// 단계화 (GIF 색 수를 줄인다)
export const q = (v, levels = 12) => Math.round(v * levels) / levels;

// 작은 해상도 그림: colorAt(x, y) -> [r,g,b] 0~255 로 w×h 버퍼를 다시 채우고 scale배로 확대해 그린다.
// 버퍼는 key(변형마다 다르게)로 재사용한다. draw 안에서만 부른다(캔버스 필요).
const bufs = new Map();
export function lowres(ctx, key, w, h, colorAt, { x = 0, y = 0, scale = 4, smooth = false } = {}) {
  let b = bufs.get(key);
  if (!b || b.cv.width !== w || b.cv.height !== h) {
    const cv = new OffscreenCanvas(w, h);
    const c = cv.getContext('2d');
    b = { cv, c, img: c.createImageData(w, h) };
    bufs.set(key, b);
  }
  const d = b.img.data;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const col = colorAt(i, j);
    const k = (j * w + i) * 4;
    d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; d[k + 3] = col[3] ?? 255;
  }
  b.c.putImageData(b.img, 0, 0);
  ctx.imageSmoothingEnabled = smooth;
  ctx.drawImage(b.cv, x, y, w * scale, h * scale);
  ctx.imageSmoothingEnabled = true;
}
