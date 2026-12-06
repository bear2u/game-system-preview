import * as D from '../src/engine/draw.js';
import { card, pixLine } from '../src/engine/nature-ui.js';
import { stepGrass } from '../src/core/nature.js';

// 옆에서 본 풀밭. 가닥 102개(뒷줄) + 101개(앞줄)를 단색 선으로 그린다. 주인공이 → 로 걸어간다.
const G = 142;
const SPEED = 1.5;
const GRASS = { radius: 13, maxBend: 1.25, pushRate: 0.35, recoverRate: 0.035 };

function makeBlades(seed, dx, hMin, hMax) {
  const rand = D.rng(seed);
  const out = [];
  for (let x = 8 + dx; x < 312; x += 3) out.push({ x, ang: 0, h: hMin + rand() * (hMax - hMin), lean: (rand() - 0.5) * 0.3 });
  return out;
}

export default {
  id: 'nature-grass',
  keys: ['right'],
  frames: 236,
  variants: [
    { label: 'OFF', sub: '가닥이 주인공에 반응하지 않음', params: { interact: false } },
    { label: 'ON', sub: '지나가면 눌렸다가 천천히 다시 섬', params: { interact: true } },
  ],
  input: (f) => ({ right: f >= 10 && f < 182 }),
  init: () => ({ x: 22, back: makeBlades(4, 0, 14, 24), front: makeBlades(9, 1.5, 7, 13), pressed: 0, rising: 0, walking: false }),
  update(s, inp, { params }) {
    s.walking = !!inp.right;
    if (inp.right) s.x += SPEED;
    const p = { ...GRASS, interact: params.interact };
    stepGrass(s.back, s.x, p);
    stepGrass(s.front, s.x, p);
    const all = [...s.back, ...s.front];
    s.pressed = all.filter((b) => Math.abs(b.ang) > 0.3).length;
    s.rising = all.filter((b) => Math.abs(b.ang) > 0.05 && Math.abs(b.ang) <= 0.3).length;
  },
  draw(ctx, s, { assets, params, frame }) {
    ctx.fillStyle = '#cdeefc'; ctx.fillRect(0, 0, 320, 180);
    ctx.fillStyle = '#7a5a3a'; ctx.fillRect(0, G, 320, 38);
    const blade = (b) => {
      const a1 = b.lean + b.ang * 0.5, a2 = b.lean + b.ang;
      const mx = b.x + Math.sin(a1) * b.h / 2, my = G - Math.cos(a1) * b.h / 2;
      const tx = mx + Math.sin(a2) * b.h / 2, ty = my - Math.cos(a2) * b.h / 2;
      pixLine(ctx, b.x, G, mx, my, 2);
      pixLine(ctx, mx, my, tx, ty, 2);
    };
    ctx.fillStyle = '#3f8f35';
    for (const b of s.back) blade(b);
    const step = s.walking ? Math.sin(frame * 0.4) * 1.5 : 0;
    D.sprite(ctx, assets.hero, Math.round(s.x), G + 1 - Math.abs(step), 42);
    ctx.fillStyle = '#6cc04a';
    for (const b of s.front) blade(b);
    if (params.interact) card(ctx, `눌린 가닥 ${s.pressed}개 · 다시 서는 중 ${s.rising}개`, 8, 164, D.C.on, 10);
    else card(ctx, `눌린 가닥 ${s.pressed}개 · 주인공이 풀을 뚫고 지나감`, 8, 164, D.C.off, 10);
  },
};
