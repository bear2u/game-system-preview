import * as D from '../src/engine/draw.js';
import { pad } from './feedback-layering.js';

const GROUND = 140;
const ROCKS = [{ f: 30, size: 6, x: 140 }, { f: 110, size: 18, x: 140 }];
const motor = (since, size, scaled) => {
  if (since < 0) return 0;
  const len = scaled ? 6 + size * 1.6 : 14;
  const amp = scaled ? Math.min(1, size / 18) : 0.5;
  return since < len ? amp * (1 - since / len) ** (scaled ? 0.6 : 0) : 0;
};
export default {
  id: 'haptics',
  keys: [],
  frames: 190,
  variants: [
    { label: 'OFF', sub: '무엇에 맞든 같은 진동', params: { scaled: false } },
    { label: 'ON', sub: '충돌 세기에 따라 진동 세기·길이 변화', params: { scaled: true } },
  ],
  init: () => ({ hist: [], f: 0, v: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    s.v = Math.max(...ROCKS.map((r) => motor(frame - r.f, r.size, params.scaled)));
    s.hist.push(s.v);
  },
  draw(ctx, s, { assets }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    D.sprite(ctx, assets.hero, 160, GROUND + 1, 44, { flash: s.v * 0.6 });
    for (const r of ROCKS) {
      const k = (s.f - (r.f - 24)) / 24;
      if (k >= 0 && k < 1) { ctx.fillStyle = '#7d6b5d'; ctx.beginPath(); ctx.arc(r.x + 20, 20 + k * 96, r.size, 0, 7); ctx.fill(); }
      if (s.f - r.f >= 0 && s.f - r.f < 30) D.text(ctx, r.size > 10 ? '큰 바위' : '작은 돌', 160, 60, { size: 10, color: D.C.white, bg: D.C.ink, align: 'center' });
    }
    pad(ctx, 40, 40, Math.sin(s.f * 2.7) * 4 * s.v, s.v > 0);
    // 모터 세기 그래프
    const gx = 196, gy = 28, gw = 112, gh = 36;
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; D.roundRect(ctx, gx - 4, gy - 4, gw + 8, gh + 18, 4); ctx.fill();
    ctx.strokeStyle = D.C.off; ctx.lineWidth = 2; ctx.beginPath();
    const st = Math.max(0, s.hist.length - gw);
    s.hist.slice(st).forEach((v, i) => (i ? ctx.lineTo(gx + i, gy + gh - v * gh) : ctx.moveTo(gx, gy + gh - v * gh)));
    ctx.stroke(); ctx.lineWidth = 1;
    D.text(ctx, '진동 모터 세기', gx, gy + gh + 8, { size: 8 });
    D.text(ctx, '시각화: 실제 진동은 GIF로 전달되지 않음', 312, 168, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'right' });
  },
};
