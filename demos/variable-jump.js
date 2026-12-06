import { platformerDemo } from '../src/engine/presets.js';
import * as D from '../src/engine/draw.js';

const solids = [{ x: 0, y: 140, w: 320, h: 40 }];
const JUMPS = [{ at: 20, hold: 4, x: 70, label: '짧게 누름' }, { at: 95, hold: 40, x: 230, label: '길게 누름' }];
export default platformerDemo({
  id: 'variable-jump',
  keys: ['right', 'jump'],
  frames: 170,
  solids, start: { x: 40, y: 140 }, pit: false, trailEvery: 2,
  variants: [
    { label: 'OFF', sub: '누르는 길이와 상관없이 같은 높이', params: { runSpeed: 1.6 } },
    { label: 'ON', sub: '일찍 떼면 낮게, 오래 누르면 높게', params: { runSpeed: 1.6, variableJump: true } },
  ],
  input: (f) => ({ right: f < 160, jump: JUMPS.some((j) => f >= j.at && f < j.at + j.hold) }),
  onInit: (s) => { s.peaks = []; s.cur = null; },
  afterStep(s, inp, { frame }) {
    const b = s.body;
    if (b.jumped) s.cur = { x: b.x + 7, top: b.y };
    if (s.cur) { if (b.y < s.cur.top) { s.cur.top = b.y; s.cur.x = b.x + 7; } }
    if (b.landed && s.cur) { s.peaks.push(s.cur); s.cur = null; }
  },
  drawOver(ctx, s) {
    for (const p of [...s.peaks, ...(s.cur ? [s.cur] : [])]) {
      const h = Math.round(140 - (p.top + 38));
      ctx.strokeStyle = D.C.info; ctx.setLineDash([3, 2]);
      ctx.beginPath(); ctx.moveTo(p.x - 18, p.top); ctx.lineTo(p.x + 18, p.top); ctx.stroke(); ctx.setLineDash([]);
      D.text(ctx, `높이 ${h}px`, p.x, p.top - 8, { size: 9, color: D.C.white, bg: D.C.info, align: 'center' });
    }
    JUMPS.forEach((j) => D.text(ctx, j.label, j.x, 160, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'center' }));
  },
});
