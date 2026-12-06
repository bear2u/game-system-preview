import * as D from '../src/engine/draw.js';
import { rgb, tag } from '../src/engine/sky-ui.js';
import { mediumStep } from '../src/core/sky.js';

// 같은 손전등 빛이 세 가지 매질(공기·안개·색 있는 물)을 140px 지난다. 6px 걸음마다 mediumStep.
const X0 = 70, X1 = 210, STEP = 6;
const ROWS = [
  { name: '공기', y: 54, sS: [0, 0, 0], sA: [0, 0, 0], box: 'rgba(255,255,255,0.0)' },
  { name: '안개 (흩어짐)', y: 102, sS: [0.016, 0.016, 0.016], sA: [0.002, 0.002, 0.002], box: 'rgba(200,205,215,0.35)' },
  { name: '색 있는 물 (흡수)', y: 150, sS: [0.001, 0.001, 0.001], sA: [0.016, 0.005, 0.0025], box: 'rgba(70,140,190,0.25)' },
].map((r) => {
  // 걸음마다 남은 빛(채널별)과 그 걸음에서 흩어진 양
  const segs = [];
  let I = [1, 1, 1], sc = [0, 0, 0], ab = [0, 0, 0];
  for (let x = X0; x < X1; x += STEP) {
    const res = [0, 1, 2].map((c) => mediumStep(I[c], r.sS[c], r.sA[c], STEP));
    segs.push({ x, I: [...I], glow: res.reduce((a, q) => a + q.scattered, 0) / 3 });
    I = res.map((q) => q.transmitted);
    sc = sc.map((v, c) => v + res[c].scattered); ab = ab.map((v, c) => v + res[c].absorbed);
  }
  const avg = (a) => (a[0] + a[1] + a[2]) / 3;
  return { ...r, segs, out: I, pass: avg(I), scat: avg(sc), abs: avg(ab) };
});

const frontAt = (f) => Math.min(X1 + 14, 30 + f * 2.4);

export default {
  id: 'sky-participating',
  keys: [],
  frames: 200,
  variants: [{ label: '개념', color: D.C.info, sub: '빛이 매질 안에서 통과 · 흩어짐 · 흡수로 나뉨', params: {} }],
  init: () => ({ front: frontAt(0) }),
  update(s, inp, { frame }) { s.front = frontAt(frame); },
  draw(ctx, s) {
    ctx.fillStyle = '#1e2430'; ctx.fillRect(0, 0, 320, 180);
    for (const r of ROWS) {
      ctx.fillStyle = r.box; ctx.fillRect(X0, r.y - 18, X1 - X0, 36);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.strokeRect(X0 + 0.5, r.y - 17.5, X1 - X0 - 1, 35);
      D.text(ctx, r.name, X0, r.y - 24, { size: 8, color: '#c9cfdb', weight: 700 });
      // 손전등
      ctx.fillStyle = '#9aa3b5'; ctx.fillRect(14, r.y - 6, 22, 12); ctx.fillStyle = '#ffe9a6'; ctx.fillRect(36, r.y - 5, 4, 10);
      // 매질 앞 공기 구간
      if (s.front > 40) { ctx.fillStyle = '#fff6d8'; ctx.fillRect(40, r.y - 2, Math.min(s.front, X0) - 40, 4); }
      // 매질 안: 남은 빛으로 줄기 색, 흩어진 빛으로 매질이 빛남
      for (const g of r.segs) {
        if (g.x > s.front) break;
        if (g.glow > 0.004) { ctx.fillStyle = `rgba(255,240,200,${Math.min(0.8, Math.round(g.glow * 40) / 4)})`; ctx.fillRect(g.x, r.y - 14, STEP, 28); }
        ctx.fillStyle = rgb(g.I.map((v) => 255 * v)); ctx.fillRect(g.x, r.y - 2, STEP, 4);
      }
      if (s.front >= X1) {
        ctx.fillStyle = rgb(r.out.map((v) => 255 * v)); ctx.fillRect(X1, r.y - 2, s.front - X1, 4);
        ctx.fillStyle = rgb(r.out.map((v) => 40 + 215 * v)); ctx.fillRect(X1 + 14, r.y - 12, 6, 24);
        D.text(ctx, `통과 ${Math.round(r.pass * 100)}%`, 232, r.y - 10, { size: 8, color: D.C.white });
        D.text(ctx, `흩어짐 ${Math.round(r.scat * 100)}%`, 232, r.y, { size: 8, color: '#ffd98a' });
        D.text(ctx, `흡수 ${Math.round(r.abs * 100)}%`, 232, r.y + 10, { size: 8, color: '#8fb8ff' });
      }
    }
    tag(ctx, '개념 그림', 30);
  },
};
