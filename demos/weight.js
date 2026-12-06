import * as D from '../src/engine/draw.js';
import { ease, createTrauma } from '../src/core/feel.js';

const GROUND = 140;
const SWINGS = [16, 110];
// 망치 각도: 0 = 위로 세움, +2.2 = 앞쪽 땅
function hammer(t, heavy) {
  if (t < 0) return 0;
  if (!heavy) { if (t < 8) return ease.linear(t / 8) * 2.2; if (t < 14) return 2.2; return Math.max(0, 2.2 - (t - 14) * 0.4); }
  if (t < 22) return -0.9 * ease.outCubic(t / 22);              // 느린 예비 동작
  if (t < 28) return -0.9 + 3.1 * ease.inCubic((t - 22) / 6);    // 빠른 내려치기
  if (t < 60) return 2.2 + Math.sin((t - 28) * 0.5) * 0.12 * Math.exp(-(t - 28) / 8); // 관성으로 떨림
  return Math.max(0, 2.2 - ease.inOutCubic(Math.min(1, (t - 60) / 26)) * 2.2); // 무겁게 들어올림
}
export default {
  id: 'weight',
  keys: ['attack'],
  frames: 210,
  variants: [
    { label: 'OFF', sub: '큰 망치가 막대기처럼 가볍게 움직임', params: { heavy: false } },
    { label: 'ON', sub: '느린 예비 동작 · 빠른 타격 · 관성 · 충격', params: { heavy: true } },
  ],
  input: (f) => ({ attack: SWINGS.some((a) => f >= a && f < a + 3) }),
  init: ({ index }) => ({ t: -1, tr: createTrauma({ decayPerFrame: 0.035, maxOffset: 7 }), parts: [], rand: D.rng(9 + index), f: 0 }),
  update(s, inp, { params, frame }) {
    s.f = frame;
    if (inp.attackPressed && s.t < 0) s.t = 0;
    if (s.t >= 0) {
      s.t++;
      const hit = params.heavy ? 28 : 8;
      if (s.t === hit && params.heavy) { s.tr.add(0.75); D.burst(s.parts, 192, GROUND, 18, s.rand, { color: '#d9c3a5', speed: 3, life: 30, r: 4, up: 1.2 }); }
      if (s.t > (params.heavy ? 90 : 24)) s.t = -1;
    }
    s.tr.tick();
    s.parts = D.tickParticles(s.parts, 0.12);
  },
  draw(ctx, s, { assets, params }) {
    ctx.save();
    const amt = s.tr.shakeAmount();
    ctx.translate(Math.sin(s.f * 1.3) * amt, Math.cos(s.f * 1.7) * amt);
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: -10, y: GROUND, w: 340, h: 50 }]);
    if (params.heavy && s.t > 28 && s.t < 120) { ctx.fillStyle = 'rgba(60,40,25,0.5)'; ctx.beginPath(); ctx.ellipse(196, GROUND + 2, 18, 3, 0, 0, 7); ctx.fill(); }
    const a = hammer(s.t, params.heavy);
    const lean = params.heavy ? a * 0.08 : 0;
    D.sprite(ctx, assets.hero, 140, GROUND + 1, 44, { rot: lean });
    ctx.save(); ctx.translate(146, GROUND - 22); ctx.rotate(a);
    ctx.fillStyle = '#7a4b2a'; ctx.fillRect(-2, -48, 4, 50);
    ctx.fillStyle = '#5b616e'; D.roundRect(ctx, -13, -64, 26, 18, 3); ctx.fill();
    ctx.fillStyle = '#8b93a7'; ctx.fillRect(-13, -64, 26, 4);
    ctx.restore();
    D.particles(ctx, s.parts);
    ctx.restore();
  },
};
