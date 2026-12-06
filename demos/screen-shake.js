import { createTrauma } from '../src/core/feel.js';
import * as D from '../src/engine/draw.js';

const GROUND = 140;
const BOOMS = [{ f: 24, x: 220 }, { f: 84, x: 90 }, { f: 92, x: 240 }, { f: 100, x: 150 }, { f: 170, x: 200 }];
const FALL = 16;

// 부드러운 의사 노이즈 (사인 합)
const noise = (t, seed) => Math.sin(t * 0.9 + seed) * 0.6 + Math.sin(t * 2.3 + seed * 3.1) * 0.3 + Math.sin(t * 5.1 + seed * 7.7) * 0.1;

export default {
  id: 'screen-shake',
  keys: [],
  frames: 240,
  variants: [
    { label: 'OFF', sub: '화면 흔들림 없음', params: { shake: false } },
    { label: 'ON', sub: '트라우마 누적 → 흔들림 = trauma²', params: { shake: true } },
  ],
  init: ({ index }) => ({ trauma: createTrauma({ decayPerFrame: 0.012, maxOffset: 10 }), parts: [], rings: [], rand: D.rng(3 + index), t: 0 }),
  update(s, inp, { frame, params }) {
    s.t = frame;
    for (const b of BOOMS) {
      if (frame === b.f) {
        s.rings.push({ x: b.x, t: 0 });
        D.burst(s.parts, b.x, GROUND - 6, 22, s.rand, { color: '#ffb224', speed: 4, life: 26, r: 3.5, up: 1.5 });
        D.burst(s.parts, b.x, GROUND - 6, 10, s.rand, { color: '#5b616e', speed: 2, life: 40, r: 5, up: 1 });
        if (params.shake) s.trauma.add(0.42);
      }
    }
    s.trauma.tick();
    s.rings = s.rings.filter((r) => ++r.t < 18);
    s.parts = D.tickParticles(s.parts, 0.1);
  },
  draw(ctx, s, { assets, params, frame }) {
    const amt = s.trauma.shakeAmount();
    ctx.save();
    if (params.shake && amt > 0) {
      ctx.translate(160, 90);
      ctx.rotate(0.012 * amt * noise(frame, 5));
      ctx.scale(1.08, 1.08);
      ctx.translate(-160 + amt * noise(frame, 1), -90 + amt * noise(frame, 2));
    }
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: -20, y: GROUND, w: 360, h: 60 }]);
    D.sprite(ctx, assets.hero, 150, GROUND + 1, 44);
    for (const b of BOOMS) {
      const k = (frame - (b.f - FALL)) / FALL;
      if (k >= 0 && k < 1) {
        const y = 10 + k * (GROUND - 16);
        ctx.fillStyle = '#1b1f27';
        ctx.beginPath(); ctx.arc(b.x, y, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffb224'; ctx.fillRect(b.x - 1, y - 10, 2, 4);
      }
    }
    for (const r of s.rings) {
      ctx.strokeStyle = `rgba(255,240,200,${1 - r.t / 18})`;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(r.x, GROUND - 6, 6 + r.t * 3, 0, Math.PI * 2); ctx.stroke();
      if (r.t < 4) { ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(r.x, GROUND - 6, 18 - r.t * 3, 0, Math.PI * 2); ctx.fill(); }
    }
    D.particles(ctx, s.parts);
    ctx.restore();
    if (params.shake) {
      D.bar(ctx, 196, 30, 70, 6, s.trauma.value, D.C.off, `trauma ${s.trauma.value.toFixed(2)}`);
      D.bar(ctx, 196, 42, 70, 6, amt / 10, D.C.accent, `흔들림 ${amt.toFixed(1)}px`);
    }
  },
};
