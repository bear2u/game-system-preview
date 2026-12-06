// 지오메트리 단위(geo) 데모가 함께 쓰는 그리기 도우미. 공용 엔진은 건드리지 않는다.
import * as D from './draw.js';

// 패널 전체 배경(매 프레임 전체를 칠해야 GIF가 작다).
export function bg(ctx, pw = 320, top = '#2a3242', bottom = '#4a5568') {
  const g = ctx.createLinearGradient(0, 0, 0, 180);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  ctx.fillStyle = g; ctx.fillRect(0, 0, pw, 180);
}

// 오른쪽 아래 작은 표시 (시뮬레이션/개념).
export function tag(ctx, str, pw = 320, y = 172) {
  D.text(ctx, str, pw - 6, y, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.72)', align: 'right' });
}

// 숫자 카드: good=true 초록, false 빨강, null 회색
export function card(ctx, str, x, y, good = null, align = 'left') {
  const color = good === null ? 'rgba(27,31,39,0.78)' : good ? D.C.on : D.C.off;
  D.text(ctx, str, x, y, { size: 10, color: D.C.white, bg: color, align });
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

// 격자 천(cols x rows 점 배열)을 칸마다 사각형으로 칠한다. 칸이 기울수록 어둡게(주름 느낌).
export function drawCloth(ctx, cl, color = [200, 60, 70]) {
  const { cols, rows, pts } = cl;
  for (let r = 0; r + 1 < rows; r++) for (let c = 0; c + 1 < cols; c++) {
    const a = pts[r * cols + c], b = pts[r * cols + c + 1], d = pts[(r + 1) * cols + c], e = pts[(r + 1) * cols + c + 1];
    const tilt = Math.abs(Math.atan2(d.x - a.x, d.y - a.y));
    const k = Math.max(0.55, 1 - tilt * 0.5) * (c % 2 ? 0.92 : 1);
    ctx.fillStyle = `rgb(${color.map((v) => Math.round(v * k)).join(',')})`;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(e.x, e.y); ctx.lineTo(d.x, d.y); ctx.closePath();
    ctx.fill(); ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1; ctx.stroke();
  }
}

// 0..1 값 배열(w*h*3, RGB 0..1)을 OffscreenCanvas로 만들어 scale배로 확대해 그린다.
export function blitRGB(ctx, buf, w, h, x, y, scale) {
  const cv = new OffscreenCanvas(w, h);
  const c = cv.getContext('2d');
  const img = c.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    img.data[i * 4] = Math.round(buf[i * 3] * 255);
    img.data[i * 4 + 1] = Math.round(buf[i * 3 + 1] * 255);
    img.data[i * 4 + 2] = Math.round(buf[i * 3 + 2] * 255);
    img.data[i * 4 + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cv, x, y, w * scale, h * scale);
  ctx.imageSmoothingEnabled = true;
}
