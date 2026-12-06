import * as D from '../src/engine/draw.js';

const GROUND = 150;
export default {
  id: 'squash-stretch',
  keys: [],
  frames: 150,
  variants: [
    { label: 'OFF', sub: '모양이 그대로인 딱딱한 튐', params: { ss: false } },
    { label: 'ON', sub: '떨어질 땐 늘어나고 닿으면 납작', params: { ss: true } },
  ],
  speed: () => 0.5,
  init: () => ({ y: 30, vy: 0, sq: 0, x: 60, vx: 0.9 }),
  update(s) {
    s.vy += 0.32; s.y += s.vy; s.x += s.vx;
    if (s.x > 270 || s.x < 50) s.vx *= -1;
    if (s.y >= GROUND) { s.y = GROUND; s.vy = -Math.max(6.2, Math.abs(s.vy) * 0.98); s.sq = 1; }
    s.sq *= 0.8;
  },
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    let sx = 1, sy = 1;
    if (params.ss) {
      const st = Math.min(0.35, Math.abs(s.vy) * 0.045);
      sx = 1 - st * 0.5 + s.sq * 0.45; sy = 1 + st - s.sq * 0.4;
    }
    ctx.fillStyle = 'rgba(27,31,39,0.18)'; ctx.beginPath(); ctx.ellipse(s.x, GROUND + 1, 20, 3, 0, 0, Math.PI * 2); ctx.fill();
    D.sprite(ctx, assets.blob, s.x, s.y + 1, 40, { sx, sy, flip: s.vx > 0 });
    if (params.ss) D.text(ctx, `가로 ${sx.toFixed(2)} · 세로 ${sy.toFixed(2)}`, 312, 30, { size: 9, color: D.C.white, bg: D.C.ink, align: 'right' });
  },
};
