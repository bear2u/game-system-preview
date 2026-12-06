// 반응성 데모가 같이 쓰는 그리기 도우미 (공용 draw.js 위에 얹는다)
import * as D from './draw.js';

export const PANEL = 'rgba(255,255,255,0.9)';
export const MUTED = '#9aa1ae';

// 흰 카드 배경
export function card(ctx, x, y, w, h, fill = PANEL) {
  ctx.fillStyle = fill;
  D.roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
}

// 시뮬레이션 표시 (오른쪽 위, 배지와 겹치지 않게)
export function simTag(ctx, str = '시뮬레이션', y = 30) {
  D.text(ctx, str, 312, y, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.6)', align: 'right' });
}

// 시간 줄: 프레임 f를 x로 바꿔 점(눈금)을 찍는다
export function timeline(ctx, { x, y, w, total, label, marks, color, now }) {
  D.text(ctx, label, x, y - 12, { size: 8, color: D.C.ink });
  ctx.fillStyle = 'rgba(27,31,39,0.15)';
  ctx.fillRect(x, y - 1, w, 2);
  ctx.fillStyle = color;
  for (const f of marks) ctx.fillRect(x + (f / total) * w - 1, y - 5, 3, 10);
  if (now !== undefined) {
    ctx.fillStyle = 'rgba(27,31,39,0.5)';
    ctx.fillRect(x + (now / total) * w, y - 7, 1, 14);
  }
}

// 돌아가는 로딩 표시
export function spinner(ctx, x, y, frame, r = 8, color = D.C.ink) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  const a = (frame / 8) * Math.PI;
  ctx.arc(x, y, r, a, a + Math.PI * 1.4);
  ctx.stroke();
  ctx.lineWidth = 1;
}

// 칼 휘두르기 호
export function slash(ctx, x, y, k, color = '#fff6c2') {
  if (k <= 0) return;
  ctx.strokeStyle = color;
  ctx.globalAlpha = k;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, 18, -1.2, -1.2 + 2.2 * (1 - k * 0.3));
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
}
