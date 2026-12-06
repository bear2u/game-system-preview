import * as D from '../src/engine/draw.js';
import * as P from '../src/engine/cam-a-post.js';
import { makeLut, sampleLut, clamp01 } from '../src/core/cam-a.js';

// 같은 낮 장면을 그린 뒤 화면 픽셀(sRGB)마다 8×8×8 LUT를 삼선형 보간으로 읽어 색을 바꾼다.
// ON 패널은 앞 절반은 '따뜻한 노을' LUT, 뒤 절반은 '차가운 밤' LUT를 쓴다.
const W = 320, H = 180, GROUND = 140, N = 8, SWITCH = 140;
const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const sat = (c, k) => { const l = luma(...c); return c.map((v) => l + (v - l) * k); };
const scurve = (v) => clamp01(v * v * (3 - 2 * v) * 0.6 + v * 0.4);

const GRADES = {
  warm: { name: '따뜻한 노을', fn: (r, g, b) => {
    let c = sat([r * 1.1 + 0.04, g * 1.0 + 0.01, b * 0.78], 1.2);
    const l = luma(...c);
    c = c.map((v, i) => v + (1 - l) * [-0.02, 0.01, 0.05][i] + l * [0.05, 0.0, -0.06][i]); // 그늘은 청록, 밝은 곳은 주황
    return c.map(scurve);
  } },
  night: { name: '차가운 밤', fn: (r, g, b) => {
    const c = sat([r, g, b], 0.55).map((v, i) => v * [0.5, 0.6, 0.85][i] + [0.0, 0.02, 0.07][i]);
    return c.map(clamp01);
  } },
};
const luts = {};
const lutOf = (key) => (luts[key] ||= makeLut(N, GRADES[key].fn));
const gradeAt = (f) => (f < SWITCH ? 'warm' : 'night');

function drawScene(c, assets, heroX) {
  P.sky(c, W, H, '#8fd3ff', '#e8f7ff', GROUND);
  P.hills(c, W, 112, D.C.hillFar, 8, 0.03);
  P.hills(c, W, 128, D.C.hillNear, 5, 0.05, 1);
  P.ground(c, W, GROUND);
  c.fillStyle = '#e5484d'; c.fillRect(250, 96, 34, 22); c.fillStyle = '#ffffff'; c.fillRect(256, 102, 22, 10); // 빨간 표지판
  c.fillStyle = '#6b4329'; c.fillRect(265, 118, 4, 22);
  if (assets.tree) D.sprite(c, assets.tree, 44, GROUND + 2, 74);
  if (assets.crate) D.sprite(c, assets.crate, 210, GROUND + 1, 26);
  if (assets.gem) D.sprite(c, assets.gem, 210, GROUND - 30, 18, { pivot: 'feet' });
  if (assets.npc) D.sprite(c, assets.npc, 300, GROUND + 1, 40, { flip: true });
  if (assets.hero) D.sprite(c, assets.hero, heroX, GROUND + 1, 42);
}

export default {
  id: 'cam-lut',
  keys: ['right'],
  frames: 280,
  variants: [
    { label: 'OFF', sub: '보정 없음', params: { lut: false } },
    { label: 'ON', sub: '화면 픽셀마다 3D LUT(8×8×8)로 색 바꾸기', params: { lut: true } },
  ],
  input: (f) => ({ right: (f >= 20 && f < 90) || (f >= 160 && f < 230) }),
  init: () => ({ x: 92, grade: 'warm', probe: null }),
  update(s, inp, { frame }) {
    if (inp.right) s.x += 0.7;
    s.grade = gradeAt(frame);
  },
  draw(ctx, s, { assets, params, index }) {
    const scr = P.surface(`lut-scene-${index}`);
    drawScene(scr.ctx, assets, s.x);
    const img = scr.ctx.getImageData(0, 0, W, H);
    const d = img.data;
    const PX = 210, PY = GROUND - 40; // 탐침: 보석
    const pin = [d[(PY * W + PX) * 4], d[(PY * W + PX) * 4 + 1], d[(PY * W + PX) * 4 + 2]];
    if (params.lut) {
      const lut = lutOf(s.grade);
      const memo = (s.memo ||= {})[s.grade] ||= new Map();
      for (let i = 0; i < d.length; i += 4) {
        const key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
        let o = memo.get(key);
        if (!o) { o = sampleLut(lut, d[i] / 255, d[i + 1] / 255, d[i + 2] / 255).map((v) => Math.round(clamp01(v) * 255)); memo.set(key, o); }
        d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2];
      }
    }
    const pout = [d[(PY * W + PX) * 4], d[(PY * W + PX) * 4 + 1], d[(PY * W + PX) * 4 + 2]];
    P.presentBytes(ctx, `lut-${index}`, d, W, H);

    // 탐침 표시
    ctx.strokeStyle = D.C.ink; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(PX, PY, 6, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1;
    const sw = (x, y, c) => { ctx.fillStyle = `rgb(${c})`; ctx.fillRect(x, y, 12, 12); ctx.strokeStyle = D.C.white; ctx.strokeRect(x + 0.5, y + 0.5, 11, 11); };
    ctx.fillStyle = 'rgba(27,31,39,0.82)'; ctx.fillRect(126, 24, 188, 34);
    D.text(ctx, '보석 픽셀', 132, 32, { size: 8, color: '#c9cfdb' });
    sw(132, 40, pin); D.text(ctx, P.hex(...pin), 148, 46, { size: 9, color: D.C.white });
    P.arrow(ctx, 196, 46, 214, 46, params.lut ? D.C.on : '#8b93a7');
    sw(220, 40, pout); D.text(ctx, P.hex(...pout), 236, 46, { size: 9, color: D.C.white });
    D.text(ctx, params.lut ? `LUT: ${GRADES[s.grade].name}` : 'LUT 없음 (그대로)', 220, 32, { size: 8, color: params.lut ? D.C.accent : '#c9cfdb' });

    if (params.lut) {
      // LUT 표 자체: 파랑 8단계마다 빨강×초록 8×8 조각 (512칸)
      const lut = lutOf(s.grade);
      const lx = 8, ly = 150;
      ctx.fillStyle = 'rgba(27,31,39,0.82)'; ctx.fillRect(lx - 4, ly - 12, 8 * 17 + 6, 30);
      for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) {
        const i = ((b * N + g) * N + r) * 3;
        ctx.fillStyle = `rgb(${[0, 1, 2].map((k) => Math.round(clamp01(lut.data[i + k]) * 255))})`;
        ctx.fillRect(lx + b * 17 + r * 2, ly + (N - 1 - g) * 2, 2, 2);
      }
      D.text(ctx, `LUT 표 8×8×8 = ${N ** 3}칸`, lx, ly - 6, { size: 8, color: D.C.white });
    }
  },
};
