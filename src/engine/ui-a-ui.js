// 인터페이스 단위 ui-a 데모가 같이 쓰는 그리기 도우미 (공용 draw.js 위에 얹는다)
import * as D from './draw.js';

export const CARD = 'rgba(255,255,255,0.92)';
export const MUTED = '#9aa1ae';

// 흰 카드 배경
export function card(ctx, x, y, w, h, fill = CARD, r = 6) {
  ctx.fillStyle = fill;
  D.roundRect(ctx, x, y, w, h, r);
  ctx.fill();
}

// 오른쪽 위 표시 (배지와 겹치지 않게 y=30, 패널 폭 기준으로 오른쪽 정렬)
export function simTag(ctx, pw, str = '시뮬레이션', y = 30) {
  D.text(ctx, str, pw - 8, y, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.6)', align: 'right' });
}

// 둥근 버튼
export function button(ctx, x, y, w, h, label, { fill = D.C.info, color = D.C.white, size = 10, stroke = null, pressed = false } = {}) {
  ctx.fillStyle = fill;
  D.roundRect(ctx, x, y + (pressed ? 2 : 0), w, h, Math.min(6, h / 3));
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1; }
  if (label) D.text(ctx, label, x + w / 2, y + h / 2 + (pressed ? 2 : 0), { size, color, align: 'center' });
}

// 마우스 화살표 커서 (끝점이 x, y)
export function cursor(ctx, x, y, { fill = D.C.white, scale = 1 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = fill; ctx.strokeStyle = D.C.ink; ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(0, 15); ctx.lineTo(4, 11); ctx.lineTo(7, 18); ctx.lineTo(10, 17); ctx.lineTo(7, 10); ctx.lineTo(12, 10);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

// 최소 저크 곡선: 손이 목표로 갈 때처럼 천천히 출발해 빨라졌다가 천천히 멈춘다 (0~1)
export function minJerk(t) {
  const k = Math.max(0, Math.min(1, t));
  return k * k * k * (10 - 15 * k + 6 * k * k);
}

// 클릭 순간 퍼지는 고리
export function ring(ctx, x, y, age, life = 14, color = D.C.accent) {
  if (age < 0 || age >= life) return;
  const k = age / life;
  ctx.strokeStyle = color;
  ctx.globalAlpha = 1 - k;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, 6 + k * 16, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 1; ctx.lineWidth = 1;
}

// 화살표 (x1,y1 → x2,y2)
export function arrow(ctx, x1, y1, x2, y2, color = D.C.ink, w = 2) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - Math.cos(a) * 5, y2 - Math.sin(a) * 5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - Math.cos(a - 0.5) * 8, y2 - Math.sin(a - 0.5) * 8);
  ctx.lineTo(x2 - Math.cos(a + 0.5) * 8, y2 - Math.sin(a + 0.5) * 8);
  ctx.closePath(); ctx.fill();
  ctx.lineWidth = 1;
}
