import { createHitstop } from '../src/core/feel.js';
import * as D from '../src/engine/draw.js';

const GROUND = 140;
const ATTACKS = [16, 76, 136];
const IMPACT = 8;
const ATK_LEN = 22;
const HOME = 178;

const inWindow = (f) => ATTACKS.some((a) => f >= a + 4 && f < a + 26);

export default {
  id: 'hitstop',
  keys: ['attack'],
  frames: 190,
  variants: [
    { label: 'OFF', sub: '맞아도 시간이 그대로 흐름', params: { hitstop: 0 } },
    { label: 'ON', sub: '적중 순간 7프레임 정지', params: { hitstop: 7 } },
  ],
  speed: (f) => (inWindow(f) ? 0.5 : 1),
  input: (f) => ({ attack: ATTACKS.some((a) => f >= a && f < a + 4) }),
  init: ({ index }) => ({ atk: -1, hs: createHitstop(), blob: { x: HOME, vx: 0, flash: 0, squash: 0 }, parts: [], rand: D.rng(7 + index), frozen: false, freezeLeft: 0 }),
  update(s, inp, { params }) {
    if (inp.attackPressed && s.atk < 0) s.atk = 0;
    s.frozen = !s.hs.tick();
    s.freezeLeft = s.hs.remaining;
    if (s.frozen) return;
    const b = s.blob;
    if (s.atk >= 0) {
      s.atk++;
      if (s.atk === IMPACT) {
        b.flash = 1; b.vx = 4.2; b.squash = 1;
        D.burst(s.parts, b.x - 22, GROUND - 22, 14, s.rand, { color: '#fffbe6', speed: 3.6, life: 18, r: 2.6 });
        D.popup(s, '-12', b.x, GROUND - 52, D.C.off, 40);
        if (params.hitstop) s.hs.trigger(params.hitstop);
      }
      if (s.atk >= ATK_LEN) s.atk = -1;
    }
    b.x += b.vx;
    b.vx *= 0.82;
    if (Math.abs(b.vx) < 0.2) b.x += (HOME - b.x) * 0.05;
    b.flash = Math.max(0, b.flash - 0.12);
    b.squash *= 0.85;
    s.parts = D.tickParticles(s.parts, 0.12);
  },
  draw(ctx, s, { assets }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    const b = s.blob;
    const shake = s.frozen ? (s.freezeLeft % 2 ? 2 : -2) : 0;
    D.sprite(ctx, assets.blob, b.x + shake, GROUND + 1, 38, { flip: false, sx: 1 + b.squash * 0.18, sy: 1 - b.squash * 0.15, flash: s.frozen ? 1 : b.flash });
    // 주인공 공격 자세: 예비 동작 → 휘두르기 → 복귀
    const a = s.atk;
    let rot = 0, dx = 0;
    if (a >= 0 && a < 6) { rot = -0.18 * (a / 6); dx = -2; }
    else if (a >= 6 && a < 12) { rot = 0.28; dx = 6; }
    else if (a >= 12) { rot = 0.28 * (1 - (a - 12) / 10); dx = 6 * (1 - (a - 12) / 10); }
    const hx = 120 + dx;
    D.sprite(ctx, assets.hero, hx, GROUND + 1, 44, { rot });
    if (a >= 6 && a <= 11) {
      const k = (Math.min(a, IMPACT) - 6) / 2;
      ctx.save();
      ctx.strokeStyle = `rgba(255,255,255,${0.95 - (a - IMPACT > 0 ? (a - IMPACT) * 0.25 : 0)})`;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        ctx.lineWidth = 6 - i * 2;
        ctx.beginPath();
        ctx.arc(hx + 6, GROUND - 26, 30 - i * 3, -1.4 + k * 0.2, 0.2 + k * 0.9);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (s.frozen || b.flash > 0.6) {
      // 임팩트 별
      ctx.save();
      ctx.translate(b.x - 20, GROUND - 22);
      ctx.fillStyle = '#fff6c2';
      ctx.beginPath();
      for (let i = 0; i < 16; i++) { const r = i % 2 ? 6 : 17; const t = (i / 16) * Math.PI * 2; ctx.lineTo(Math.cos(t) * r, Math.sin(t) * r); }
      ctx.fill();
      ctx.restore();
    }
    D.particles(ctx, s.parts);
    if (s.frozen) D.text(ctx, `히트스톱 ${s.freezeLeft + 1}f 남음`, 160, 40, { size: 12, color: D.C.white, bg: D.C.info, align: 'center' });
    D.drawPopups(ctx, s);
  },
};
