// 재질(mat-b) 데모가 함께 쓰는 그리기 도우미 (공용 엔진은 건드리지 않는다).
// 텍스처는 작은 해상도로 계산해 OffscreenCanvas에 담고, 확대해서 그린다.
import * as D from './draw.js';

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const rgb = (c) => (typeof c === 'string' ? hex(c) : c);

// colorAt(x, y) -> '#rrggbb' | [r,g,b] | null(투명). key가 같으면 다시 계산하지 않는다.
const cache = new Map();
export function pix(key, w, h, colorAt) {
  if (key && cache.has(key)) return cache.get(key);
  const cv = new OffscreenCanvas(w, h);
  const c = cv.getContext('2d');
  const img = c.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const col = colorAt(x, y);
    if (!col) continue;
    const [r, g, b] = rgb(col);
    const i = (y * w + x) * 4;
    img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  if (key) cache.set(key, cv);
  return cv;
}

export function blit(ctx, cv, x, y, scale, smooth = false) {
  ctx.imageSmoothingEnabled = smooth;
  ctx.drawImage(cv, x, y, cv.width * scale, cv.height * scale);
  ctx.imageSmoothingEnabled = true;
}

// 오른쪽 아래 작은 표시 (시뮬레이션/개념). 패널 폭 기준으로 오른쪽 정렬.
export function tag(ctx, str, y = 172, pw = 320) {
  D.text(ctx, str, pw - 6, y, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.72)', align: 'right' });
}

// 숫자 카드
export function card(ctx, str, x, y, good, align = 'left') {
  D.text(ctx, str, x, y, { size: 10, color: D.C.white, bg: good ? D.C.on : D.C.off, align });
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
