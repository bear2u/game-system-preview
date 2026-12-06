import { platformerDemo, drawHero } from '../src/engine/presets.js';
import * as D from '../src/engine/draw.js';

const solids = [{ x: 0, y: 140, w: 320, h: 40 }];
for (let i = 0; i < 8; i++) solids.push({ x: 80 + i * 18, y: 132 - i * 8, w: 320, h: 8 });
export default platformerDemo({
  id: 'step-offset',
  keys: ['right'],
  frames: 170,
  solids, start: { x: 20, y: 140 }, pit: false, showTrail: false,
  variants: [
    { label: 'OFF', sub: '한 칸마다 그림이 툭툭 튐', params: { runSpeed: 1.5, stepHeight: 9, smooth: false } },
    { label: 'ON', sub: '그림 높이를 부드럽게 보정', params: { runSpeed: 1.5, stepHeight: 9, smooth: true } },
  ],
  input: (f) => ({ right: f >= 10 && f < 165 }),
  onInit: (s) => { s.offset = 0; s.ys = []; },
  afterStep(s, inp, { params }) {
    const b = s.body;
    if (params.smooth) { s.offset += b.stepped; s.offset *= 0.78; } else s.offset = 0;
    s.ys.push(b.y + b.h + s.offset);
  },
  drawBody(ctx, s, { assets }) { drawHero(ctx, assets, s.body, { dy: s.offset }); },
  drawOver(ctx, s) {
    // 화면에 그려진 발 높이 그래프
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; D.roundRect(ctx, 8, 26, 112, 50, 4); ctx.fill();
    ctx.strokeStyle = D.C.info; ctx.lineWidth = 2; ctx.beginPath();
    const n = s.ys.length, st = Math.max(0, n - 100);
    for (let i = st; i < n; i++) { const x = 14 + (i - st), y = 30 + (s.ys[i] - 64) * 0.55; i === st ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    ctx.stroke(); ctx.lineWidth = 1;
    D.text(ctx, '그려진 발 높이', 14, 70, { size: 8 });
  },
});
