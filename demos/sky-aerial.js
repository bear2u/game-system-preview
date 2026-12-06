import * as D from '../src/engine/draw.js';
import { rgb } from '../src/engine/sky-ui.js';
import { fogAmount, applyFog } from '../src/core/sky.js';

// 산 능선 4겹(거리 1·4·10·25km)과 멀어지는 열기구. 공기 밀도 0.08/km.
const DENSITY = 0.08;
const HAZE = [196, 226, 245]; // 지평선 하늘색
const MOUNTAIN = [58, 112, 64];
const BALLOON = [225, 60, 50];
const RIDGES = [
  { d: 25, base: 98, amp: 26, seed: 4 },
  { d: 10, base: 114, amp: 30, seed: 3 },
  { d: 4, base: 132, amp: 26, seed: 2 },
  { d: 1, base: 156, amp: 18, seed: 1 },
].map((r) => {
  const rand = D.rng(r.seed * 97);
  const pts = [];
  let h = rand();
  for (let x = -10; x <= 330; x += 10) { h = Math.max(0, Math.min(1, h + (rand() - 0.5) * 0.5)); pts.push([x, r.base - h * r.amp]); }
  return { ...r, pts };
});

function balloonAt(frame) {
  const k = Math.min(1, frame / 230);
  const d = 1.5 * (30 / 1.5) ** k; // 1.5km → 30km (로그로 멀어짐)
  return { d, x: 70 + 190 * k, y: 120 - 52 * Math.sqrt(k), r: 22 / d + 2.5 };
}

function drawBalloon(ctx, b, color) {
  ctx.fillStyle = rgb(color);
  ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
  ctx.fillRect(b.x - b.r * 0.25, b.y + b.r * 1.2, b.r * 0.5, b.r * 0.4);
}

export default {
  id: 'sky-aerial',
  keys: [],
  frames: 250,
  variants: [
    { label: 'OFF', sub: '거리와 상관없이 같은 색', params: { density: 0 } },
    { label: 'ON', sub: '대기 원근: 멀수록 하늘색과 섞임', params: { density: DENSITY } },
  ],
  init: () => ({ b: balloonAt(0) }),
  update(s, inp, { frame }) { s.b = balloonAt(frame); },
  draw(ctx, s, { params }) {
    const g = ctx.createLinearGradient(0, 0, 0, 110);
    g.addColorStop(0, '#7cc4f2'); g.addColorStop(1, rgb(HAZE));
    ctx.fillStyle = g; ctx.fillRect(0, 0, 320, 180);
    const b = s.b;
    let drawn = false;
    for (const r of RIDGES) {
      if (!drawn && b.d > r.d) { drawBalloon(ctx, b, applyFog(BALLOON, HAZE, fogAmount(b.d, params.density))); drawn = true; }
      const f = fogAmount(r.d, params.density);
      ctx.fillStyle = rgb(applyFog(MOUNTAIN, HAZE, f));
      ctx.beginPath(); ctx.moveTo(-10, 180);
      for (const [x, y] of r.pts) ctx.lineTo(x, y);
      ctx.lineTo(330, 180); ctx.fill();
      ctx.strokeStyle = 'rgba(27,31,39,0.25)'; ctx.lineWidth = 1;
      const lx = 300, ly = r.base - r.amp - 2;
      D.text(ctx, `${r.d}km ${Math.round(f * 100)}%`, lx, Math.max(30, ly + 8), { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.6)', align: 'right', pad: 2 });
    }
    if (!drawn) drawBalloon(ctx, b, applyFog(BALLOON, HAZE, fogAmount(b.d, params.density)));
    const f = fogAmount(b.d, params.density);
    D.text(ctx, `열기구 ${b.d.toFixed(1)}km → 하늘색 ${Math.round(f * 100)}%`, 8, 32, { size: 10, color: D.C.white, bg: params.density ? D.C.on : D.C.off });
    D.text(ctx, '숫자 = 하늘색이 섞인 비율', 8, 48, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.6)' });
  },
};
