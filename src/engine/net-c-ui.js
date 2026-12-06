// net-c 단위 데모가 같이 쓰는 그리기 도우미 (공용 draw.js 위에 얹는다)
import * as D from './draw.js';

export const MUTED = '#9aa1ae';
export const PAPER = 'rgba(255,255,255,0.92)';
export const DARK = 'rgba(27,31,39,0.72)';

// 오른쪽 위 표시(시뮬레이션·개념 등). pw는 패널 폭.
export function tag(ctx, str, y = 30, pw = D.PANEL_W) {
  D.text(ctx, str, pw - 6, y, { size: 9, color: D.C.white, bg: DARK, align: 'right' });
}

// 둥근 카드
export function card(ctx, x, y, w, h, fill = PAPER) {
  ctx.fillStyle = fill;
  D.roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
}

// 고정폭 숫자/코드 글자
export function mono(ctx, str, x, y, { size = 9, color = D.C.ink, align = 'left', weight = 700 } = {}) {
  ctx.save();
  ctx.font = `${weight} ${size}px Menlo, "SF Mono", monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y + 1);
  ctx.restore();
}

// 판정 칩: ok면 초록, 아니면 빨강
export function verdict(ctx, str, x, y, ok, o = {}) {
  D.text(ctx, str, x, y, { size: 10, color: D.C.white, bg: ok ? D.C.on : D.C.off, ...o });
}

// 화면 안쪽으로 x를 가둔다 (말풍선이 패널 밖으로 잘리지 않게)
export const inside = (x, margin = 60, pw = D.PANEL_W) => Math.max(margin, Math.min(pw - margin, x));
