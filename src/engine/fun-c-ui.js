// fun-c 단위 데모가 같이 쓰는 그리기 도우미 (공용 draw.js 위에 얹는다)
import * as D from './draw.js';

export const CARD = 'rgba(255,255,255,0.9)';
export const MUTED = '#9aa1ae';

export function card(ctx, x, y, w, h, fill = CARD) {
  ctx.fillStyle = fill;
  D.roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
}

// 오른쪽 위 시뮬레이션 표시 (패널 폭 기준)
export function simTag(ctx, str, pw = D.PANEL_W, y = 30) {
  D.text(ctx, str, pw - 8, y, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.6)', align: 'right' });
}

export function dashed(ctx, x1, y1, x2, y2, color = D.C.ink, width = 1.5) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash([4, 3]);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.restore();
}

export function arrow(ctx, x1, y1, x2, y2, color = D.C.ink, width = 2) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.save();
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - Math.cos(a) * 5, y2 - Math.sin(a) * 5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - Math.cos(a - 0.5) * 7, y2 - Math.sin(a - 0.5) * 7);
  ctx.lineTo(x2 - Math.cos(a + 0.5) * 7, y2 - Math.sin(a + 0.5) * 7);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function dot(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

// 평평한 땅 (D.solids 는 20px 이상 높이를 가정)
export function ground(ctx, y = 140, w = D.PANEL_W) {
  D.solids(ctx, [{ x: 0, y, w, h: D.PANEL_H - y }]);
}
