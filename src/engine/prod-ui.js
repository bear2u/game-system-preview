// prod 단위 데모가 같이 쓰는 그리기 도우미 (공용 draw.js 위에 얹는다)
import * as D from './draw.js';

export const MUTED = '#6b7280';
export const PAPER = 'rgba(255,255,255,0.92)';
export const DARK = 'rgba(27,31,39,0.72)';

// 패널 전체를 단색 그라데이션 하늘로 먼저 칠한다(GIF 용량을 위해 매 프레임 전체를 칠함).
export function plainBg(ctx, pw = D.PANEL_W) {
  const g = ctx.createLinearGradient(0, 0, 0, D.PANEL_H);
  g.addColorStop(0, '#dfe7f2');
  g.addColorStop(1, '#f4f6fa');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, pw, D.PANEL_H);
}

// 오른쪽 위 표시(시뮬레이션·개념 등)
export function tag(ctx, str, y = 30, pw = D.PANEL_W) {
  D.text(ctx, str, pw - 6, y, { size: 9, color: D.C.white, bg: DARK, align: 'right' });
}

export function card(ctx, x, y, w, h, fill = PAPER) {
  ctx.fillStyle = fill;
  D.roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
}

export function mono(ctx, str, x, y, { size = 9, color = D.C.ink, align = 'left', weight = 700 } = {}) {
  ctx.save();
  ctx.font = `${weight} ${size}px Menlo, "SF Mono", monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y + 1);
  ctx.restore();
}

// 아래쪽 판정 줄
export function verdict(ctx, str, ok, y = 166, pw = D.PANEL_W, bg = null) {
  D.text(ctx, str, pw / 2, y, { size: 10, color: D.C.white, bg: bg || (ok ? D.C.on : D.C.off), align: 'center' });
}

export const rgbStr = (c) => `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;
