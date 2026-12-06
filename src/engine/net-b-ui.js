// net-b 단위 데모가 같이 쓰는 그리기 도우미 (공용 draw.js 위에 얹는다)
import * as D from './draw.js';

export const MUTED = '#9aa1ae';
export const PANEL_BG = '#eef2f7';

// 시뮬레이션/개념 표시: 오른쪽 위, 배지와 겹치지 않게. pw는 패널 폭.
export function tag(ctx, str, y = 30, pw = D.PANEL_W) {
  D.text(ctx, str, pw - 6, y, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.65)', align: 'right' });
}

// 흰 카드
export function card(ctx, x, y, w, h, fill = 'rgba(255,255,255,0.92)', stroke = null) {
  ctx.fillStyle = fill;
  D.roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}

// 평평한 배경(움직이는 장식 없이)
export function plain(ctx, pw = D.PANEL_W, color = PANEL_BG) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, pw, D.PANEL_H);
}

// 화살표 (x1,y1) → (x2,y2)
export function arrow(ctx, x1, y1, x2, y2, color = D.C.ink, w = 2) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - Math.cos(a) * 5, y2 - Math.sin(a) * 5); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - Math.cos(a - 0.5) * 8, y2 - Math.sin(a - 0.5) * 8);
  ctx.lineTo(x2 - Math.cos(a + 0.5) * 8, y2 - Math.sin(a + 0.5) * 8);
  ctx.closePath(); ctx.fill();
}

// 둥근 사각 칸 + 가운데 글자
export function chip(ctx, x, y, w, h, fill, str, o = {}) {
  ctx.fillStyle = fill;
  D.roundRect(ctx, x, y, w, h, o.r ?? 4);
  ctx.fill();
  if (o.stroke) { ctx.strokeStyle = o.stroke; ctx.lineWidth = o.lw || 2; ctx.stroke(); }
  if (str) D.text(ctx, str, x + w / 2, y + h / 2, { size: o.size || 9, color: o.color || D.C.white, align: 'center' });
}

export const sec = (frames) => (frames / 60).toFixed(1);
export const ms = (frames) => Math.round((frames * 1000) / 60);
