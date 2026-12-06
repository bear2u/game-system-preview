import * as D from '../src/engine/draw.js';
import { ease } from '../src/core/feel.js';

const GROUND = 140;
const JUMPS = [20, 100];
// 점프 한 번의 몸 상태: 예고 동작(웅크림) → 상승 → 하강 → 착지 후속 동작(눌림 → 튀어오름 → 안정)
function pose(t, principles) {
  const PREP = principles ? 8 : 0;
  const AIR = 34;
  if (t < 0) return { y: 0, sx: 1, sy: 1, label: '' };
  if (t < PREP) { const k = ease.outCubic(t / PREP); return { y: 0, sx: 1 + 0.18 * k, sy: 1 - 0.22 * k, label: '예고 동작' }; }
  const u = t - PREP;
  if (u < AIR) { const k = u / AIR; const y = -4 * 60 * k * (1 - k); const st = principles ? 0.12 * (1 - Math.abs(0.5 - k) * 2) : 0; return { y, sx: 1 - st * 0.6, sy: 1 + st, label: principles ? '' : '' }; }
  const v = u - AIR;
  if (!principles || v > 22) return { y: 0, sx: 1, sy: 1, label: '' };
  // 감쇠 진동: 눌렸다가 지나쳐 늘어났다가 돌아옴
  const amp = Math.exp(-v / 7) * Math.cos(v * 0.45);
  return { y: 0, sx: 1 + 0.2 * amp, sy: 1 - 0.24 * amp, label: v < 6 ? '후속 동작' : '오버슈트 → 안정' };
}
export default {
  id: 'anim-principles',
  keys: ['jump'],
  frames: 190,
  variants: [
    { label: 'OFF', sub: '바로 뛰고 바로 멈춤', params: { p: false } },
    { label: 'ON', sub: '예고 동작 · 후속 동작 · 오버슈트', params: { p: true } },
  ],
  speed: (f) => 0.5,
  input: (f) => ({ jump: JUMPS.some((j) => f >= j && f < j + 3) }),
  init: () => ({ t: -1 }),
  update(s, inp) { if (inp.jumpPressed) s.t = 0; else if (s.t >= 0) s.t++; },
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    const p = pose(s.t, params.p);
    ctx.fillStyle = 'rgba(27,31,39,0.18)'; ctx.beginPath(); ctx.ellipse(160, GROUND + 1, 16 * (1 + p.y / 120), 3, 0, 0, Math.PI * 2); ctx.fill();
    D.sprite(ctx, assets.hero, 160, GROUND + 1 + p.y, 48, { sx: p.sx, sy: p.sy });
    if (p.label) D.text(ctx, p.label, 160, 40, { size: 11, color: D.C.white, bg: D.C.info, align: 'center' });
  },
};
