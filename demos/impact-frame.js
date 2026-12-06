import * as D from '../src/engine/draw.js';

const GROUND = 140;
const ATTACKS = [14, 84];
const CONTACT = 9;
export default {
  id: 'impact-frame',
  keys: ['attack'],
  frames: 160,
  variants: [
    { label: 'OFF', sub: '효과가 접촉 6프레임 뒤에 나옴', params: { delay: 6, impact: false } },
    { label: 'ON', sub: '접촉 순간에 효과 + 임팩트 프레임', params: { delay: 0, impact: true } },
  ],
  speed: (f) => (ATTACKS.some((a) => f >= a + 4 && f < a + 24) ? 0.25 : 1),
  input: (f) => ({ attack: ATTACKS.some((a) => f >= a && f < a + 3) }),
  init: ({ index }) => ({ atk: -1, fx: -1, parts: [], rand: D.rng(5 + index), popups: [] }),
  update(s, inp, { params }) {
    if (inp.attackPressed) s.atk = 0;
    if (s.atk >= 0) {
      s.atk++;
      if (s.atk === CONTACT + params.delay) { s.fx = 0; D.burst(s.parts, 176, GROUND - 22, 14, s.rand, { color: '#fff3b0', speed: 3.4, life: 16, r: 2.6 }); D.popup(s, params.delay ? '효과 (늦음)' : '효과 = 접촉', 176, GROUND - 58, params.delay ? D.C.off : D.C.on, 40); }
      if (s.atk >= 30) s.atk = -1;
    }
    if (s.fx >= 0 && ++s.fx > 12) s.fx = -1;
    s.parts = D.tickParticles(s.parts, 0.1);
  },
  draw(ctx, s, { assets, params }) {
    const a = s.atk;
    const impactNow = params.impact && a >= CONTACT && a < CONTACT + 2;
    if (impactNow) {
      // 임팩트 프레임: 배경을 하얗게, 인물을 검은 실루엣으로
      ctx.fillStyle = '#fffdf2'; ctx.fillRect(0, 0, 320, 180);
      ctx.strokeStyle = '#1b1f27'; ctx.lineWidth = 2;
      for (let i = 0; i < 18; i++) { const t = (i / 18) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(176 + Math.cos(t) * 30, 118 + Math.sin(t) * 30); ctx.lineTo(176 + Math.cos(t) * 200, 118 + Math.sin(t) * 200); ctx.stroke(); }
      ctx.lineWidth = 1;
    } else {
      D.background(ctx, { pit: false });
      D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    }
    const sil = impactNow ? { flash: 0 } : {};
    const rot = a < 0 ? 0 : a < 6 ? -0.15 : a < 14 ? 0.3 : 0.3 * Math.max(0, 1 - (a - 14) / 12);
    if (impactNow) {
      ctx.save(); ctx.filter = 'brightness(0)';
      D.sprite(ctx, assets.blob, 200, GROUND + 1, 36);
      D.sprite(ctx, assets.hero, 150, GROUND + 1, 44, { rot });
      ctx.restore();
    } else {
      D.sprite(ctx, assets.blob, 200, GROUND + 1, 36, { flash: s.fx >= 0 ? 1 - s.fx / 12 : 0 });
      D.sprite(ctx, assets.hero, 144 + (a >= 6 && a < 16 ? 6 : 0), GROUND + 1, 44, { rot });
      if (a >= 6 && a < 13) {
        ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(152, GROUND - 26, 30, -1.3, -0.6 + (a - 6) * 0.22); ctx.stroke(); ctx.lineWidth = 1;
      }
      if (s.fx >= 0) {
        ctx.save(); ctx.translate(176, GROUND - 22); ctx.fillStyle = `rgba(255,246,194,${1 - s.fx / 12})`;
        ctx.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 6 : 18 + s.fx; const t = (i / 16) * Math.PI * 2; ctx.lineTo(Math.cos(t) * r, Math.sin(t) * r); } ctx.fill(); ctx.restore();
      }
      D.particles(ctx, s.parts);
    }
    if (a >= 0) D.text(ctx, `공격 ${a}f · 접촉 ${CONTACT}f`, 160, 34, { size: 10, color: D.C.white, bg: a === CONTACT ? D.C.info : 'rgba(27,31,39,0.7)', align: 'center' });
    D.drawPopups(ctx, s);
  },
};
