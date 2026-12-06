import * as D from '../src/engine/draw.js';
import { ease } from '../src/core/feel.js';

const DUR = 36;
const OPEN = [10, 110], CLOSE = [60, 160];
export default {
  id: 'easing',
  keys: [],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '선형: 같은 속도로 움직이다 뚝 멈춤', params: { fn: 'linear' } },
    { label: 'ON', sub: '이징: 빠르게 나와 천천히 멈춤 (outBack)', params: { fn: 'outBack' } },
  ],
  init: () => ({ t: 0, dir: 0, start: -1 }),
  update(s, inp, { frame }) {
    if (OPEN.includes(frame)) { s.dir = 1; s.start = frame; }
    if (CLOSE.includes(frame)) { s.dir = -1; s.start = frame; }
    s.k = s.start < 0 ? 0 : Math.min(1, (frame - s.start) / DUR);
  },
  draw(ctx, s, { params }) {
    D.background(ctx, { hills: false, pit: false });
    const f = ease[params.fn];
    const prog = s.dir >= 0 ? f(s.k) : 1 - (params.fn === 'linear' ? s.k : ease.inCubic(s.k));
    const x = -150 + prog * 170;
    ctx.fillStyle = 'rgba(27,31,39,0.88)'; D.roundRect(ctx, x, 34, 140, 120, 8); ctx.fill();
    ['계속하기', '설정', '도감', '나가기'].forEach((t, i) => {
      ctx.fillStyle = i === 0 ? D.C.accent : '#2c3340'; D.roundRect(ctx, x + 12, 48 + i * 26, 116, 20, 4); ctx.fill();
      D.text(ctx, t, x + 22, 58 + i * 26, { size: 10, color: i === 0 ? D.C.ink : '#e6e9ef' });
    });
    // 곡선 그래프
    const gx = 200, gy = 40, gw = 100, gh = 80;
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; D.roundRect(ctx, gx - 8, gy - 10, gw + 16, gh + 30, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(27,31,39,0.3)'; ctx.strokeRect(gx, gy, gw, gh);
    ctx.strokeStyle = D.C.info; ctx.lineWidth = 2; ctx.beginPath();
    for (let i = 0; i <= 40; i++) { const t = i / 40; const px = gx + t * gw, py = gy + gh - f(t) * gh; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke(); ctx.lineWidth = 1;
    if (s.dir > 0 && s.k < 1) { ctx.fillStyle = D.C.off; ctx.beginPath(); ctx.arc(gx + s.k * gw, gy + gh - f(s.k) * gh, 4, 0, Math.PI * 2); ctx.fill(); }
    D.text(ctx, `${params.fn}(t)`, gx + gw / 2, gy + gh + 12, { size: 9, align: 'center' });
  },
};
