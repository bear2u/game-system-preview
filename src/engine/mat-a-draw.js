// 재질 단위(mat-a) 데모가 함께 쓰는 그리기 도우미 (공용 엔진은 건드리지 않는다).
// 픽셀 계산은 작은 해상도로 하고 nearest로 키운다. 색은 계단화해 GIF 디더를 줄인다.
import * as D from './draw.js';

export const BG = '#3a3f4b';
export const FLOOR = '#2f333d';

const srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
// 선형 밝기 → 0~255 (levels 단계)
export const toByte = (v, levels = 24) => Math.round(Math.round(srgb(Math.max(0, Math.min(1, v))) * levels) / levels * 255);

export function panel(ctx, pw = 320, color = BG) {
  ctx.fillStyle = color; ctx.fillRect(0, 0, pw, 180);
}

// colorAt(x, y) → [r, g, b] 선형(0~1) 또는 null(투명). 크기별 캔버스를 다시 쓴다. draw에서만 부른다.
const canvases = new Map();
export function pixels(ctx, x0, y0, w, h, scale, colorAt, levels = 24) {
  const key = `${w}x${h}`;
  let cv = canvases.get(key);
  if (!cv) { cv = new OffscreenCanvas(w, h); canvases.set(key, cv); }
  const c = cv.getContext('2d');
  const img = c.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const col = colorAt(x, y);
    const o = (y * w + x) * 4;
    if (!col) continue;
    img.data[o] = toByte(col[0], levels); img.data[o + 1] = toByte(col[1], levels); img.data[o + 2] = toByte(col[2], levels); img.data[o + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cv, x0, y0, w * scale, h * scale);
  ctx.imageSmoothingEnabled = true;
}

// 공(원판): 지름 res칸을 scale배로. shade(n, v, x, y) → 선형 rgb. 시선 v는 화면 밖 [0,0,1].
const VIEW = [0, 0, 1];
export function ball(ctx, cx, cy, res, scale, shade, levels = 24) {
  const r = res / 2;
  pixels(ctx, Math.round(cx - r * scale), Math.round(cy - r * scale), res, res, scale, (x, y) => {
    const dx = (x + 0.5 - r) / r, dy = -(y + 0.5 - r) / r;
    const rr = dx * dx + dy * dy;
    if (rr > 1) return null;
    return shade([dx, dy, Math.sqrt(1 - rr)], VIEW, x, y);
  }, levels);
}

// 오른쪽 아래 작은 표시 (개념/시뮬레이션). 패널 폭 기준 오른쪽 정렬.
export function tag(ctx, str, pw = 320, y = 172) {
  D.text(ctx, str, pw - 6, y, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.8)', align: 'right' });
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

// 광원 표시: 노란 점
export function sun(ctx, x, y, color = '#ffd84d', r = 5) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = D.C.ink; ctx.lineWidth = 1; ctx.stroke();
}

// 숫자 카드: 가운데 정렬, 배경색
export function card(ctx, str, x, y, bg = 'rgba(27,31,39,0.8)', size = 9) {
  D.text(ctx, str, x, y, { size, color: D.C.white, bg, align: 'center' });
}

// 공 둘레에 광원 위치 표시: l(빛 방향)의 x, y를 화면에 투영. 뒤쪽(z<0)이면 속이 빈 점 + '뒤'.
export function lightMarker(ctx, cx, cy, rad, l, color = '#ffd84d') {
  const k = Math.hypot(l[0], l[1]) || 1;
  const x = cx + (l[0] / k) * rad, y = cy - (l[1] / k) * rad;
  if (l[2] >= 0) { sun(ctx, x, y, color); return; }
  ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.stroke(); ctx.lineWidth = 1;
  D.text(ctx, '뒤', x, y - 11, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.8)', align: 'center' });
}

// 같은 각도 a(라디안)로 원을 그리는 빛: 공 앞쪽에서 z 만큼 띄운 원 궤도
export const frontOrbit = (a, z = 0.75) => {
  const s = Math.sqrt(1 - z * z);
  return [Math.cos(a) * s, Math.sin(a) * s, z];
};
// 수평으로 공 둘레를 도는 빛(앞 → 옆 → 뒤): a=0 이면 정면, y는 살짝 위
export const sideOrbit = (a, y = 0.3) => {
  const s = Math.sqrt(1 - y * y);
  return [Math.sin(a) * s, y, Math.cos(a) * s];
};

// 빛이 자리마다 hold프레임 머물며 spots자리를 도는 각도(라디안). GIF 용량을 위해 계단 이동.
export const steppedAngle = (f, hold, spots, start = 0) => start + (Math.floor(f / hold) % spots) / spots * Math.PI * 2;

// 공 위 픽셀 (px, py) (0~res) → 법선. 공 밖이면 null.
export function ballNormal(px, py, res) {
  const r = res / 2, dx = (px + 0.5 - r) / r, dy = -(py + 0.5 - r) / r, rr = dx * dx + dy * dy;
  return rr > 1 ? null : [dx, dy, Math.sqrt(1 - rr)];
}
