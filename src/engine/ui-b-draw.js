// 인터페이스 단위 ui-b 데모가 같이 쓰는 그리기 도우미 (공용 draw.js 위에 얹는다)
import * as D from './draw.js';

export const MUTED = '#9aa1ae';
export const DARK = 'rgba(27,31,39,0.78)';

// 흰 카드 배경
export function card(ctx, x, y, w, h, fill = 'rgba(255,255,255,0.92)', r = 6) {
  ctx.fillStyle = fill;
  D.roundRect(ctx, x, y, w, h, r);
  ctx.fill();
}

// 시뮬레이션 표시 (패널 오른쪽 위, 패널 폭 기준)
export function simTag(ctx, pw, str = '시뮬레이션', y = 12) {
  D.text(ctx, str, pw - 6, y, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.6)', align: 'right' });
}

// 상태 카드: 결과 숫자를 OFF/ON 색으로 (good=true면 초록)
export function stat(ctx, str, x, y, good, align = 'left', size = 10) {
  D.text(ctx, str, x, y, { size, color: D.C.white, bg: good ? D.C.on : D.C.off, align });
}

// 메뉴 버튼
export function button(ctx, b, { focus = false, ring = true, fill = '#2c3340', color = '#e8ebf2', size = 11 } = {}) {
  ctx.fillStyle = fill;
  D.roundRect(ctx, b.x, b.y, b.w, b.h, 5); ctx.fill();
  if (focus && ring) {
    ctx.strokeStyle = D.C.accent; ctx.lineWidth = 3;
    D.roundRect(ctx, b.x - 3, b.y - 3, b.w + 6, b.h + 6, 7); ctx.stroke();
    ctx.lineWidth = 1;
  }
  D.text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, { size, color, align: 'center' });
}

// 오프스크린 캔버스 (draw 안에서만 부른다: node에는 없다)
const offs = new Map();
export function offscreen(key, w, h) {
  let c = offs.get(key);
  if (!c || c.width !== w || c.height !== h) { c = new OffscreenCanvas(w, h); offs.set(key, c); }
  return c;
}

// 탑다운 지도 위 화살표
export function arrow(ctx, x, y, angle, len = 10, color = D.C.accent) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(len, 0); ctx.lineTo(-len * 0.6, -len * 0.6); ctx.lineTo(-len * 0.3, 0); ctx.lineTo(-len * 0.6, len * 0.6); ctx.closePath(); ctx.fill();
  ctx.restore();
}
