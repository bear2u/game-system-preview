import { createBody, step } from '../src/core/platformer.js';
import { follow } from '../src/core/feel.js';
import * as D from '../src/engine/draw.js';
import { drawHero } from '../src/engine/presets.js';

const solids = [
  { x: -200, y: 160, w: 1200, h: 60 }, { x: 140, y: 120, w: 60, h: 10 }, { x: 240, y: 80, w: 60, h: 10 },
  { x: 340, y: 40, w: 70, h: 10 }, { x: 460, y: 90, w: 60, h: 10 }, { x: 560, y: 130, w: 80, h: 10 },
];
export default {
  id: 'camera-smoothing',
  keys: ['right', 'jump'],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '카메라가 캐릭터에 딱 붙어 따라감', params: { k: 1 } },
    { label: 'ON', sub: '남은 거리의 8%씩 부드럽게 따라감', params: { k: 0.08 } },
  ],
  input: (f) => ({ right: f >= 10 && f < 240, jump: [40, 80, 118, 160].some((j) => f >= j && f < j + 22) }),
  init: () => ({ body: createBody({ x: 40, y: 122, w: 14, h: 38 }), cx: 47, cy: 120, path: [] }),
  update(s, inp, { params }) {
    const b = s.body;
    step(b, inp, { solids }, { runSpeed: 2.1, jumpVel: -7.6 });
    s.cx = follow(s.cx, b.x + 7, params.k);
    s.cy = follow(s.cy, b.y + 10, params.k);
    s.path.push({ x: s.cx, y: s.cy });
  },
  draw(ctx, s, { assets }) {
    const ox = Math.round(160 - s.cx), oy = Math.round(90 - s.cy);
    const g = ctx.createLinearGradient(0, 0, 0, 180); g.addColorStop(0, D.C.skyTop); g.addColorStop(1, D.C.skyBottom);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 320, 180);
    ctx.save(); ctx.translate(ox, oy);
    ctx.strokeStyle = 'rgba(27,31,39,0.12)';
    for (let x = -200; x < 1000; x += 40) { ctx.beginPath(); ctx.moveTo(x, -200); ctx.lineTo(x, 300); ctx.stroke(); }
    for (let y = -200; y < 300; y += 40) { ctx.beginPath(); ctx.moveTo(-200, y); ctx.lineTo(1000, y); ctx.stroke(); }
    D.solids(ctx, solids);
    ctx.strokeStyle = 'rgba(229,72,77,0.7)'; ctx.lineWidth = 2; ctx.beginPath();
    s.path.slice(-120).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke(); ctx.lineWidth = 1;
    drawHero(ctx, assets, s.body, { facing: 1 });
    ctx.restore();
    ctx.strokeStyle = 'rgba(229,72,77,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(154, 90); ctx.lineTo(166, 90); ctx.moveTo(160, 84); ctx.lineTo(160, 96); ctx.stroke(); ctx.lineWidth = 1;
    D.text(ctx, '빨간 선 = 카메라 중심이 지나간 길', 312, 168, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'right' });
  },
};
