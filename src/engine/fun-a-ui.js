// fun-a 단위 데모가 같이 쓰는 그리기 도우미 (공용 draw.js 위에 얹는다)
import * as D from './draw.js';

export const MUTED = '#9aa1ae';
export const GOLD = '#f5b700';
export const GEM = '#7c5cff';

// 흰 카드 배경
export function card(ctx, x, y, w, h, fill = 'rgba(255,255,255,0.9)') {
  ctx.fillStyle = fill;
  D.roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
}

// 패널 오른쪽 위 작은 표시 (패널 폭 기준으로 오른쪽 정렬)
export function tag(ctx, pw, str, y = 30) {
  D.text(ctx, str, pw - 8, y, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.65)', align: 'right' });
}

// 아래쪽 바닥 (흙 블록 한 줄)
export function ground(ctx, pw, y = 140) {
  D.solids(ctx, [{ x: 0, y, w: pw, h: 180 - y }]);
}

// 금화 하나
export function coin(ctx, x, y, r = 5) {
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe27a';
  ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, Math.PI * 2); ctx.fill();
}

// 화살표 (x1,y1) → (x2,y2)
export function arrow(ctx, x1, y1, x2, y2, color = D.C.ink, w = 2) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - Math.cos(a) * 5, y2 - Math.sin(a) * 5); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - Math.cos(a - 0.5) * 7, y2 - Math.sin(a - 0.5) * 7);
  ctx.lineTo(x2 - Math.cos(a + 0.5) * 7, y2 - Math.sin(a + 0.5) * 7);
  ctx.closePath(); ctx.fill();
  ctx.lineWidth = 1;
}

// 불꽃 하나 (아래 가운데가 (x, y))
export function flame(ctx, x, y, size, t, alpha = 1) {
  const wob = Math.sin(t * 0.7 + x) * size * 0.15;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath(); ctx.moveTo(x - size * 0.5, y); ctx.quadraticCurveTo(x + wob, y - size * 1.6, x + size * 0.5, y); ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath(); ctx.moveTo(x - size * 0.25, y); ctx.quadraticCurveTo(x + wob * 0.5, y - size * 0.9, x + size * 0.25, y); ctx.fill();
  ctx.globalAlpha = 1;
}

// 번개 지그재그
export function zap(ctx, x, y, w, t, color = '#ffe14d') {
  ctx.strokeStyle = color; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 6; i++) {
    const px = x + (i / 6) * w, py = y + ((i + t) % 2 ? -5 : 5);
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.stroke(); ctx.lineWidth = 1;
}

export const ELEMENT_COLOR = { 불: '#ff7a1a', 물: '#3e9bff', 전기: '#f5c400' };
