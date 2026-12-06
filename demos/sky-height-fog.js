import * as D from '../src/engine/draw.js';
import { rgb } from '../src/engine/sky-ui.js';
import { heightFogDepth, fogFromDepth, applyFog } from '../src/core/sky.js';

// 골짜기 옆모습. 화면 y=160이 높이 0m, 1px = 8m. 카메라는 높이 300m.
const altOf = (y) => (160 - y) * 8;
const CAM = 300;
const BASE = 0.002, K = 1 / 120; // ON: 바닥 밀도 0.002/m, 120m 오를 때마다 1/e
const UNIFORM = 0.00015; // OFF: 높이와 상관없는 거리 포그
const FOG = [222, 230, 236];
const fogAt = (y, d, on) => (on ? fogFromDepth(heightFogDepth(CAM, altOf(y), d, BASE, K)) : fogFromDepth(UNIFORM * d));

function ridge(seed, base, amp, x0 = -10, x1 = 330) {
  const rand = D.rng(seed);
  const pts = [];
  let h = rand();
  for (let x = x0; x <= x1; x += 12) { h = Math.max(0, Math.min(1, h + (rand() - 0.5) * 0.6)); pts.push([x, base - h * amp]); }
  return pts;
}
const FAR = { d: 12000, color: [92, 110, 130], pts: ridge(11, 62, 36) };
const MID = { d: 4000, color: [70, 116, 74], pts: [[-10, 140], [40, 120], [110, 70], [140, 64], [175, 78], [230, 104], [290, 120], [330, 116]] };
const NEAR = { d: 700, color: [52, 92, 50], pts: [[-10, 112], [30, 108], [70, 124], [100, 150], [130, 166]] };
const HOUSES = [200, 222, 244, 270];
const STATION = { x: 196, y: 152 }, TOP = { x: 140, y: 66 };

function layer(ctx, L, on, bottom = 180) {
  const top = Math.min(...L.pts.map((p) => p[1]));
  const g = ctx.createLinearGradient(0, top, 0, 160);
  for (let i = 0; i <= 8; i++) {
    const y = top + ((160 - top) * i) / 8;
    g.addColorStop(i / 8, rgb(applyFog(L.color, FOG, fogAt(y, L.d, on))));
  }
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(L.pts[0][0], bottom);
  for (const [x, y] of L.pts) ctx.lineTo(x, y);
  ctx.lineTo(L.pts[L.pts.length - 1][0], bottom); ctx.fill();
}

const carAt = (f) => { const k = (1 - Math.cos((Math.min(f, 230) / 230) * Math.PI)) / 2; return { x: STATION.x + (TOP.x - STATION.x) * k, y: STATION.y + (TOP.y - STATION.y) * k }; };

export default {
  id: 'sky-height-fog',
  keys: [],
  frames: 250,
  variants: [
    { label: 'OFF', sub: '거리 포그: 높이와 상관없이 고름', params: { on: false } },
    { label: 'ON', sub: '높이 포그: 낮은 곳만 짙음', params: { on: true } },
  ],
  init: () => ({ car: carAt(0) }),
  update(s, inp, { frame }) { s.car = carAt(frame); },
  draw(ctx, s, { params }) {
    const on = params.on;
    const g = ctx.createLinearGradient(0, 0, 0, 160);
    g.addColorStop(0, '#6fb6ea'); g.addColorStop(1, '#cfe6f4');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 320, 180);
    layer(ctx, FAR, on);
    layer(ctx, MID, on);
    // 골짜기 마을 (2.5km, 높이 0~60m)
    for (const hx of HOUSES) {
      ctx.fillStyle = rgb(applyFog([200, 80, 60], FOG, fogAt(150, 2500, on))); ctx.fillRect(hx, 146, 14, 6);
      ctx.fillStyle = rgb(applyFog([240, 230, 210], FOG, fogAt(156, 2500, on))); ctx.fillRect(hx + 1, 152, 12, 8);
    }
    ctx.fillStyle = rgb(applyFog([80, 120, 70], FOG, fogAt(166, 2500, on))); ctx.fillRect(0, 160, 320, 20);
    // 케이블카 (4km 산)
    const lc = rgb(applyFog([40, 40, 40], FOG, fogAt(110, 4000, on)));
    ctx.strokeStyle = lc; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(STATION.x, STATION.y - 6); ctx.lineTo(TOP.x, TOP.y - 6); ctx.stroke();
    const c = s.car;
    const fc = fogAt(c.y, 4000, on);
    ctx.fillStyle = rgb(applyFog([230, 60, 50], FOG, fc)); ctx.fillRect(c.x - 6, c.y - 4, 12, 9);
    layer(ctx, NEAR, on);
    // 높이 눈금
    for (const a of [0, 400, 800]) {
      const y = 160 - a / 8;
      D.text(ctx, `${a}m`, 316, y, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.55)', align: 'right', pad: 2 });
    }
    D.text(ctx, `케이블카 높이 ${Math.round(altOf(c.y))}m → 안개 ${Math.round(fc * 100)}%`, 8, 32, { size: 10, color: D.C.white, bg: on ? D.C.on : D.C.off });
    D.text(ctx, `봉우리(${altOf(TOP.y)}m) ${Math.round(fogAt(TOP.y, 4000, on) * 100)}% · 마을(0m) ${Math.round(fogAt(158, 2500, on) * 100)}%`, 8, 48, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.7)' });
  },
};
