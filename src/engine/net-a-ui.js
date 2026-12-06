// net-a 단위 데모가 같이 쓰는 그리기 도우미 (공용 draw.js 위에 얹는다)
import * as D from './draw.js';

export const MUTED = '#9aa1ae';
export const PACKET = '#3e63dd';

// 시뮬레이션 표시: 오른쪽 위, 배지와 겹치지 않게. pw는 패널 폭.
export function simTag(ctx, str, y = 30, pw = D.PANEL_W) {
  D.text(ctx, str, pw - 6, y, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.65)', align: 'right' });
}

// 흰 카드
export function card(ctx, x, y, w, h, fill = 'rgba(255,255,255,0.9)') {
  ctx.fillStyle = fill;
  D.roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
}

// 날아가는 패킷 점
export function packet(ctx, x, y, color = PACKET, r = 3) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

// 지나온 위치 점 (오래된 것일수록 흐리게)
export function dots(ctx, pts, color, r = 2) {
  pts.forEach((p, i) => {
    ctx.globalAlpha = 0.25 + 0.75 * (i + 1) / pts.length;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  });
  ctx.globalAlpha = 1;
}

// 둥근 막대 하나 (가로 시간 줄 위의 칸)
export function block(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}
