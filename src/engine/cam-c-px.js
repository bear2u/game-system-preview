// cam-c 데모의 그리기 도우미 (공용 엔진은 건드리지 않는다).
// 작은 버퍼(0~1 실수 rgb)를 오프스크린 캔버스에 옮기고 확대해서 drawImage로 그린다.
// putImageData는 하네스의 이동·자르기를 무시하므로 화면에는 쓰지 않는다.
import * as D from './draw.js';

const canvases = new Map();
function off(key, w, h) {
  let o = canvases.get(key);
  if (!o || o.cv.width !== w || o.cv.height !== h) {
    const cv = new OffscreenCanvas(w, h);
    o = { cv, c: cv.getContext('2d'), img: null };
    o.img = o.c.createImageData(w, h);
    canvases.set(key, o);
  }
  return o;
}

// rgb(Float32Array, 칸마다 3개)를 화면에 그린다. q: 채널 단계 수(거칠게 양자화하면 수렴한 칸이 프레임마다 같다)
export function drawBuf(ctx, key, w, h, rgb, x, y, scale, q = 32) {
  const o = off(key, w, h);
  const d = o.img.data;
  for (let p = 0; p < w * h; p++) {
    for (let c = 0; c < 3; c++) {
      const v = Math.max(0, Math.min(1, rgb[p * 3 + c]));
      d[p * 4 + c] = Math.round(Math.round(v * q) / q * 255);
    }
    d[p * 4 + 3] = 255;
  }
  o.c.putImageData(o.img, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(o.cv, x, y, w * scale, h * scale);
  ctx.imageSmoothingEnabled = true;
}

// 회색조 값(0~1) 버퍼를 두 색 사이로 그린다
export function drawGray(ctx, key, w, h, val, x, y, scale, lo = [0, 0, 0], hi = [1, 1, 1], q = 32) {
  const rgb = new Float32Array(w * h * 3);
  for (let p = 0; p < w * h; p++) for (let c = 0; c < 3; c++) rgb[p * 3 + c] = lo[c] + (hi[c] - lo[c]) * val[p];
  drawBuf(ctx, key, w, h, rgb, x, y, scale, q);
}

export function panelBg(ctx, pw, color = '#20262f') {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, pw, 180);
}

// 오른쪽 아래 작은 표시 (시뮬레이션/개념). 패널 폭 기준.
export function tag(ctx, str, pw, y = 172) {
  D.text(ctx, str, pw - 6, y, { size: 8, color: D.C.white, bg: 'rgba(0,0,0,0.55)', align: 'right' });
}

// 숫자 카드 (good: 초록, false: 빨강, null: 회색)
export function card(ctx, str, x, y, good, align = 'left', size = 10) {
  const bg = good === null ? 'rgba(27,31,39,0.85)' : good ? D.C.on : D.C.off;
  D.text(ctx, str, x, y, { size, color: D.C.white, bg, align });
}

export function arrow(ctx, x0, y0, x1, y1, color, width = 2, head = 5) {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  const a = Math.atan2(y1 - y0, x1 - x0);
  ctx.beginPath(); ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - Math.cos(a - 0.5) * head, y1 - Math.sin(a - 0.5) * head);
  ctx.lineTo(x1 - Math.cos(a + 0.5) * head, y1 - Math.sin(a + 0.5) * head);
  ctx.fill(); ctx.lineWidth = 1;
}

export function frameRect(ctx, x, y, w, h, color = '#0d1016', lw = 2) {
  ctx.strokeStyle = color; ctx.lineWidth = lw;
  ctx.strokeRect(x - lw / 2, y - lw / 2, w + lw, h + lw);
  ctx.lineWidth = 1;
}
