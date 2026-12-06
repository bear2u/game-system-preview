// 재미와 동기(fun-b) 데모가 같이 쓰는 그리기 도우미 (공용 draw.js 위에 얹는다)
import * as D from './draw.js';

export const MUTED = '#9aa1ae';
export const CONCEPT = D.C.info;

export function card(ctx, x, y, w, h, fill = 'rgba(255,255,255,0.9)') {
  ctx.fillStyle = fill;
  D.roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
}

// 오른쪽 위 꼬리표 (배지와 겹치지 않게 패널 폭 기준으로 오른쪽 정렬)
export function tag(ctx, pw, str, y = 30) {
  D.text(ctx, str, pw - 6, y, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.6)', align: 'right' });
}

export function flag(ctx, x, groundY, h = 34, color = D.C.off) {
  ctx.fillStyle = D.C.ink;
  ctx.fillRect(x - 1, groundY - h, 2, h);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(x + 1, groundY - h); ctx.lineTo(x + 15, groundY - h + 5); ctx.lineTo(x + 1, groundY - h + 10); ctx.fill();
}

export function dashed(ctx, x1, y1, x2, y2, color = 'rgba(27,31,39,0.5)', w = 1) {
  ctx.strokeStyle = color; ctx.lineWidth = w;
  ctx.setLineDash([3, 3]);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.setLineDash([]); ctx.lineWidth = 1;
}

export function arrow(ctx, x1, y1, x2, y2, color, w = 2) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - Math.cos(a) * 5, y2 - Math.sin(a) * 5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - Math.cos(a - 0.5) * 8, y2 - Math.sin(a - 0.5) * 8);
  ctx.lineTo(x2 - Math.cos(a + 0.5) * 8, y2 - Math.sin(a + 0.5) * 8);
  ctx.fill(); ctx.lineWidth = 1;
}

export const secs = (f) => (f / 60).toFixed(2);
