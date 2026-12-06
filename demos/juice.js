import { createHitstop, createTrauma } from '../src/core/feel.js';
import * as D from '../src/engine/draw.js';

const GROUND = 140;
const ATTACKS = [20, 62, 104];
const JUMP = 140;
const noise = (t, s) => Math.sin(t * 1.1 + s) * 0.7 + Math.sin(t * 2.9 + s * 2) * 0.3;
export default {
  id: 'juice',
  keys: ['attack', 'jump'],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '규칙은 같고 꾸밈만 없음', params: { juice: false } },
    { label: 'ON', sub: '히트스톱·흔들림·번쩍임·파편·찌그러짐·먼지', params: { juice: true } },
  ],
  input: (f) => ({ attack: ATTACKS.some((a) => f >= a && f < a + 3), jump: f >= JUMP && f < JUMP + 3 }),
  init: ({ index }) => ({ atk: -1, hs: createHitstop(), tr: createTrauma({ decayPerFrame: 0.04, maxOffset: 6 }), blob: { x: 186, vx: 0, flash: 0, sq: 0 }, hy: 0, hvy: 0, hsq: 0, parts: [], rand: D.rng(21 + index), popups: [], f: 0 }),
  update(s, inp, { params, frame }) {
    s.f = frame;
    if (inp.attackPressed && s.atk < 0) s.atk = 0;
    if (inp.jumpPressed && s.hy === 0) { s.hvy = -6; if (params.juice) s.hsq = -1; }
    if (!s.hs.tick()) return;
    s.tr.tick();
    const b = s.blob;
    if (s.atk >= 0) {
      s.atk++;
      if (s.atk === 8) {
        b.vx = 3.5;
        if (params.juice) {
          b.flash = 1; b.sq = 1; s.hs.trigger(5); s.tr.add(0.5);
          D.burst(s.parts, b.x - 18, GROUND - 20, 16, s.rand, { color: '#c9ffd9', speed: 3.5, life: 22, r: 3 });
          D.popup(s, '-12', b.x, GROUND - 50, D.C.off, 40);
        }
      }
      if (s.atk >= 22) s.atk = -1;
    }
    b.x += b.vx; b.vx *= 0.8; if (Math.abs(b.vx) < 0.2) b.x += (186 - b.x) * 0.06;
    b.flash = Math.max(0, b.flash - 0.15); b.sq *= 0.82;
    if (s.hvy !== 0 || s.hy < 0) {
      s.hy += s.hvy; s.hvy += 0.35;
      if (s.hy >= 0) { s.hy = 0; s.hvy = 0; if (params.juice) { s.hsq = 1; s.tr.add(0.2); D.burst(s.parts, 120, GROUND, 10, s.rand, { color: '#d9c3a5', speed: 2, life: 20, r: 3, up: 0.6 }); } }
    }
    s.hsq *= 0.8;
    s.parts = D.tickParticles(s.parts, 0.12);
  },
  draw(ctx, s, { assets, params }) {
    ctx.save();
    const amt = s.tr.shakeAmount();
    if (amt > 0) ctx.translate(amt * noise(s.f, 1), amt * noise(s.f, 4));
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: -10, y: GROUND, w: 340, h: 50 }]);
    const b = s.blob;
    D.sprite(ctx, assets.blob, b.x, GROUND + 1, 36, { sx: 1 + b.sq * 0.25, sy: 1 - b.sq * 0.2, flash: b.flash });
    const a = s.atk;
    const rot = a < 0 ? 0 : a < 5 ? -0.15 : a < 12 ? 0.28 : 0.28 * (1 - (a - 12) / 10);
    const sq = s.hsq;
    D.sprite(ctx, assets.hero, 120 + (a >= 5 && a < 14 ? 5 : 0), GROUND + 1 + s.hy, 44, { rot, sx: 1 + sq * 0.15, sy: 1 - sq * 0.18 });
    if (params.juice && a >= 5 && a < 12) {
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(130, GROUND - 26, 30, -1.3, -0.5 + (a - 5) * 0.2); ctx.stroke(); ctx.lineWidth = 1;
    }
    D.particles(ctx, s.parts);
    ctx.restore();
    D.drawPopups(ctx, s);
  },
};
