// 오디오 단위(audio) 데모가 함께 쓰는 그리기 도우미 (공용 엔진은 건드리지 않는다).
// 소리는 GIF에 담기지 않으므로 귀, 파형, 스펙트럼, 음량 막대를 도형으로 그린다.
import * as D from './draw.js';

export const INK = D.C.ink;

// 패널 전체를 먼저 칠한다 (GIF 용량). 위는 장면, 아래(graphTop부터)는 그래프 바탕.
export function panel(ctx, { pw = 320, sky = ['#9fd8ff', '#e6f6ff'], graphTop = 104, graphBg = '#f4f1ea' } = {}) {
  const g = ctx.createLinearGradient(0, 0, 0, graphTop);
  g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, pw, graphTop);
  ctx.fillStyle = graphBg; ctx.fillRect(0, graphTop, pw, 180 - graphTop);
  ctx.fillStyle = '#c9c2b2'; ctx.fillRect(0, graphTop, pw, 1);
}

// 오른쪽 위/아래 작은 표시 (시뮬레이션/개념). 패널 폭 기준 오른쪽 정렬.
export function tag(ctx, str, y = 31, pw = 320) {
  D.text(ctx, str, pw - 6, y, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.72)', align: 'right' });
}

// 숫자 카드 (실제로 계산한 값)
export function card(ctx, str, x, y, color = 'rgba(27,31,39,0.82)', size = 9, align = 'left') {
  D.text(ctx, str, x, y, { size, color: D.C.white, bg: color, align });
}

export function label(ctx, str, x, y, color = INK, size = 8, align = 'left') {
  D.text(ctx, str, x, y, { size, color, align });
}

// 귀 모양 (이모지 대신 도형). side: 'L'이면 왼쪽 귀(바깥이 왼쪽), 'R'이면 오른쪽 귀.
export function ear(ctx, x, y, r = 7, color = '#f2c6a0', side = 'R') {
  ctx.save();
  ctx.translate(x, y);
  if (side === 'L') ctx.scale(-1, 1);
  ctx.fillStyle = color; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(0, 0, r * 0.7, r, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -r * 0.15, r * 0.38, Math.PI * 1.1, Math.PI * 2.4); ctx.stroke();
  ctx.restore(); ctx.lineWidth = 1;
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

// 정수 좌표 꺾은선 (점 배열 [{x,y}])
export function polyline(ctx, pts, color, width = 1.5) {
  if (pts.length < 2) return;
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(Math.round(p.x) + 0.5, Math.round(p.y) + 0.5) : ctx.moveTo(Math.round(p.x) + 0.5, Math.round(p.y) + 0.5)));
  ctx.stroke(); ctx.lineWidth = 1;
}

// 세로 막대 하나 (frac 0~1, 아래에서 위로)
export function vbar(ctx, x, yBottom, w, h, frac, color, track = 'rgba(27,31,39,0.12)') {
  ctx.fillStyle = track; ctx.fillRect(x, yBottom - h, w, h);
  const fh = Math.round(Math.max(0, Math.min(1, frac)) * h);
  ctx.fillStyle = color; ctx.fillRect(x, yBottom - fh, w, fh);
}

// 가로 막대 하나 (frac 0~1)
export function hbar(ctx, x, y, w, h, frac, color, track = 'rgba(27,31,39,0.12)') {
  ctx.fillStyle = track; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color; ctx.fillRect(x, y, Math.round(Math.max(0, Math.min(1, frac)) * w), h);
}

// 스피커 모양 음원 (작은 도형)
export function speaker(ctx, x, y, color = INK, s = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(x - 5 * s, y - 3 * s, 4 * s, 6 * s);
  ctx.beginPath(); ctx.moveTo(x - 1 * s, y - 3 * s); ctx.lineTo(x + 4 * s, y - 7 * s); ctx.lineTo(x + 4 * s, y + 7 * s); ctx.lineTo(x - 1 * s, y + 3 * s); ctx.fill();
}

// 소리 퍼짐 호 (n개, 크기 = 음량)
export function soundArcs(ctx, x, y, n, color, dir = 0, gap = 4) {
  ctx.strokeStyle = color; ctx.lineWidth = 1.5;
  for (let i = 1; i <= n; i++) { ctx.beginPath(); ctx.arc(x, y, i * gap, dir - 0.7, dir + 0.7); ctx.stroke(); }
  ctx.lineWidth = 1;
}

// 간단한 자동차 (구급차)
export function car(ctx, x, y, light = true) {
  ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 14, y - 9, 28, 9);
  ctx.fillStyle = '#e5484d'; ctx.fillRect(x - 14, y - 5, 28, 2);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 4, y - 14, 14, 6);
  ctx.fillStyle = '#7fb6e6'; ctx.fillRect(x + 3, y - 13, 6, 4);
  ctx.fillStyle = light ? '#3e63dd' : '#9aa6c8'; ctx.fillRect(x - 2, y - 17, 5, 3);
  ctx.strokeStyle = INK; ctx.strokeRect(x - 13.5, y - 8.5, 27, 8);
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(x - 8, y, 3, 0, 7); ctx.arc(x + 8, y, 3, 0, 7); ctx.fill();
}
