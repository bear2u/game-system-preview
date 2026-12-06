import { createSandbox, placeBlock, toppleStep, levels } from '../src/core/fun-b.js';
import * as D from '../src/engine/draw.js';

const KEY = '클릭';
const CELL = 16;
const G = 140;
const PIT = [9, 10];
const BASE = Array.from({ length: 20 }, (_, i) => (PIT.includes(i) ? -2 : 0));
const CLICKS = [4, 4, 4, 4, 4, 4, 4, 4, 9, 10, 9, 10, 15, 15, 15, 15];
const T0 = 12, EVERY = 11;
const clickAt = (f) => { const i = (f - T0) / EVERY; return Number.isInteger(i) && i >= 0 && i < CLICKS.length ? CLICKS[i] : null; };
const colX = (c) => c * CELL;
const topY = (lv) => G - lv * CELL;

function cursor(ctx, x, y, bad) {
  ctx.fillStyle = bad ? D.C.off : D.C.white; ctx.strokeStyle = D.C.ink; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 14); ctx.lineTo(x + 4, y + 10); ctx.lineTo(x + 7, y + 16); ctx.lineTo(x + 9, y + 15); ctx.lineTo(x + 6, y + 9); ctx.lineTo(x + 11, y + 9); ctx.closePath();
  ctx.fill(); ctx.stroke(); ctx.lineWidth = 1;
}

export default {
  id: 'fun-sandbox',
  keys: [KEY],
  frames: T0 + EVERY * CLICKS.length + 40,
  variants: [
    { label: 'OFF', sub: '목표 모드: 구덩이에만 놓기', params: { allowed: PIT, goalLevel: 0 } },
    { label: 'ON', sub: '샌드박스: 어디든 쌓고 무너뜨림', params: { allowed: null, goalLevel: null } },
  ],
  input: (f) => ({ [KEY]: clickAt(f) !== null || clickAt(f - 1) !== null || clickAt(f - 2) !== null }),
  init: ({ params }) => ({
    sb: createSandbox({ base: BASE, maxLevel: 7, allowed: params.allowed, goalLevel: params.goalLevel }),
    placed: 0, rejected: 0, flash: {}, cur: null, bad: 0, popups: [], f: 0, cascade: false,
  }),
  update(s, inp, { frame }) {
    s.f = frame;
    if (s.bad > 0) s.bad--;
    const col = clickAt(frame);
    if (col !== null) {
      s.cur = col;
      const r = placeBlock(s.sb, col);
      if (r === 'placed') { s.placed++; s.flash[`${col}:${levels(s.sb)[col]}`] = 10; }
      else { s.rejected++; s.bad = 10; if (s.rejected === 1 || col !== CLICKS[(frame - T0) / EVERY - 1]) D.popup(s, '여기엔 못 놓음', Math.min(260, Math.max(60, colX(col) + 8)), 84, D.C.off, 36); }
    }
    if (frame % 3 === 0) {
      const mv = toppleStep(s.sb);
      if (mv) {
        if (!s.cascade) D.popup(s, '와르르!', colX(mv.from) + 8, topY(levels(s.sb)[mv.from]) - 14, D.C.accent, 30);
        s.cascade = true;
        s.flash[`${mv.to}:${levels(s.sb)[mv.to]}`] = 8;
      } else s.cascade = false;
    }
    for (const k of Object.keys(s.flash)) if (--s.flash[k] <= 0) delete s.flash[k];
  },
  trace: (s) => ({ lv: levels(s.sb).join(''), placed: s.placed, rej: s.rejected, top: s.sb.topples }),
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#cfeeff'; ctx.fillRect(0, 0, 320, 180);
    D.solids(ctx, [{ x: 0, y: G, w: colX(PIT[0]), h: 40 }, { x: colX(PIT[1] + 1), y: G, w: 320 - colX(PIT[1] + 1), h: 40 }]);
    ctx.fillStyle = '#3d4f63'; ctx.fillRect(colX(PIT[0]), G, CELL * PIT.length, 40);
    if (params.allowed) {
      ctx.strokeStyle = D.C.on; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
      ctx.strokeRect(colX(PIT[0]) + 1, G - 1, CELL * PIT.length - 2, 2 * CELL); ctx.setLineDash([]); ctx.lineWidth = 1;
    }
    const sb = s.sb;
    sb.h.forEach((n, c) => {
      for (let k = 1; k <= n; k++) {
        const lv = sb.base[c] + k;
        const x = colX(c), y = topY(lv);
        ctx.fillStyle = '#c58b4a'; ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
        ctx.strokeStyle = '#7a4f24'; ctx.strokeRect(x + 1.5, y + 1.5, CELL - 3, CELL - 3);
        if (s.flash[`${c}:${lv}`]) { ctx.strokeStyle = D.C.white; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, CELL - 2, CELL - 2); ctx.lineWidth = 1; }
      }
    });
    if (s.cur !== null) {
      const lv = levels(sb)[s.cur];
      cursor(ctx, colX(s.cur) + 8, Math.min(topY(lv) - 22, 110), s.bad > 0);
    }
    const goal = !!params.allowed;
    const filled = goal && PIT.every((c) => levels(sb)[c] >= 0);
    const head = goal ? (filled ? '목표 달성 · 더 할 일 없음' : '목표: 구덩이 메우기') : '목표 없음 · 쌓고 무너뜨리기';
    D.text(ctx, head, 8, 32, { size: 9, color: D.C.white, bg: filled ? D.C.ink : 'rgba(27,31,39,0.6)' });
    const stat = goal ? `놓음 ${s.placed} · 거절 ${s.rejected}` : `놓음 ${s.placed} · 무너짐 ${sb.topples}`;
    D.text(ctx, stat, 312, 32, { size: 9, color: D.C.white, bg: goal && s.rejected ? D.C.off : D.C.on, align: 'right' });
    D.drawPopups(ctx, s);
  },
};
