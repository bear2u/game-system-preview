import * as D from '../src/engine/draw.js';
import { tag, step } from '../src/engine/light-c-ui.js';
import { tileLights, shadeLights } from '../src/core/light-c.js';

// 계산 해상도 80×40칸, 한 칸 4px → 화면 320×160 (y 20부터). 타일 10칸(40px) → 8×4 = 32타일
const W = 80, H = 40, CELL = 4, TOP = 20, TILE = 10;
const COLORS = [[1, 0.55, 0.2], [0.3, 0.6, 1], [1, 0.3, 0.45], [0.4, 1, 0.5], [1, 0.9, 0.4], [0.7, 0.45, 1]];
const rand = D.rng(7);
// 고정된 횃불 17개 + 좌우로 오가는 등불 1개 (움직이는 영역을 좁혀 GIF를 작게)
const FIXED = Array.from({ length: 17 }, (_, i) => ({ x: 4 + rand() * 72, y: 3 + rand() * 34, r: 5 + rand() * 6, c: COLORS[i % COLORS.length] }));
const lightsAt = (f) => [...FIXED, { x: 40 + Math.sin(f * 0.026) * 26, y: 9, r: 7, c: [1, 0.95, 0.75] }];
const PROBE = { x: 52, y: 14 };

export default {
  id: 'light-clustered',
  keys: [],
  frames: 240,
  variants: [
    { label: 'OFF', sub: '픽셀마다 빛 18개 전부 계산', params: { tiles: false } },
    { label: 'ON', sub: '타일마다 닿는 빛만 골라 계산', params: { tiles: true } },
  ],
  init: ({ params }) => measure({ f: 0 }, params),
  update(s, inp, { frame, params }) { s.f = frame; measure(s, params); },
  trace: (s) => ({ evals: s.evals, perPx: +(s.evals / (W * H)).toFixed(1), probe: s.probeList.length }),
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#10131c'; ctx.fillRect(0, 0, D.PANEL_W, D.PANEL_H);
    // 조명 결과 (두 패널이 같은 그림이어야 한다)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 3;
      const c = [0, 1, 2].map((k) => Math.round((0.1 + 0.9 * step(1 - Math.exp(-1.6 * s.img[o + k]), 4)) * 255));
      ctx.fillStyle = `rgb(${Math.round(c[0] * 0.55)},${Math.round(c[1] * 0.55)},${Math.round(c[2] * 0.6)})`;
      ctx.fillRect(x * CELL, TOP + y * CELL, CELL, CELL);
    }
    const px = (PROBE.x + 0.5) * CELL, py = TOP + (PROBE.y + 0.5) * CELL;
    // 탐침 픽셀이 계산하는 빛까지 선
    ctx.lineWidth = 1;
    for (const i of s.probeList) {
      const l = s.lights[i];
      ctx.strokeStyle = params.tiles ? 'rgba(48,164,108,0.95)' : 'rgba(229,72,77,0.7)';
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(l.x * CELL, TOP + l.y * CELL); ctx.stroke();
    }
    // 빛 중심
    for (const l of s.lights) {
      ctx.fillStyle = `rgb(${l.c.map((v) => Math.round(150 + v * 105)).join(',')})`;
      ctx.beginPath(); ctx.arc(l.x * CELL, TOP + l.y * CELL, 2.5, 0, 7); ctx.fill();
    }
    if (params.tiles) {
      // 타일 격자와 타일마다 닿는 빛 개수
      const t = s.tiles;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      for (let tx = 1; tx < t.cols; tx++) { ctx.beginPath(); ctx.moveTo(tx * TILE * CELL + 0.5, TOP); ctx.lineTo(tx * TILE * CELL + 0.5, D.PANEL_H); ctx.stroke(); }
      for (let ty = 1; ty < t.rows; ty++) { ctx.beginPath(); ctx.moveTo(0, TOP + ty * TILE * CELL + 0.5); ctx.lineTo(D.PANEL_W, TOP + ty * TILE * CELL + 0.5); ctx.stroke(); }
      t.lists.forEach((list, k) => {
        const tx = k % t.cols, ty = Math.floor(k / t.cols);
        D.text(ctx, String(list.length), tx * TILE * CELL + 4, TOP + ty * TILE * CELL + 8, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.75)', pad: 2 });
      });
      const k = Math.floor(PROBE.y / TILE) * t.cols + Math.floor(PROBE.x / TILE);
      ctx.strokeStyle = D.C.on; ctx.lineWidth = 2;
      ctx.strokeRect((k % t.cols) * TILE * CELL + 1, TOP + Math.floor(k / t.cols) * TILE * CELL + 1, TILE * CELL - 2, TILE * CELL - 2);
      ctx.lineWidth = 1;
    }
    ctx.fillStyle = D.C.white; ctx.fillRect(px - 2, py - 2, 4, 4);
    ctx.strokeStyle = D.C.ink; ctx.strokeRect(px - 2.5, py - 2.5, 5, 5);
    const per = s.evals / (W * H);
    D.text(ctx, `이 픽셀: 빛 ${s.probeList.length}개 계산`, px, py - 12, { size: 9, color: D.C.white, bg: params.tiles ? D.C.on : D.C.off, align: 'center' });
    D.text(ctx, `픽셀당 평균 ${per.toFixed(1)}번 · 합계 ${s.evals.toLocaleString('en-US')}번`, 6, 168, { size: 10, color: D.C.white, bg: params.tiles ? D.C.on : D.C.off });
    tag(ctx, '빛 18개 · 80×40 (시뮬레이션)', 168);
  },
};

function measure(s, params) {
  s.lights = lightsAt(s.f);
  s.tiles = tileLights(s.lights, W, H, TILE);
  const r = shadeLights(s.lights, W, H, params.tiles ? s.tiles : null);
  s.img = r.img; s.evals = r.evals;
  s.probeList = params.tiles ? s.tiles.lists[Math.floor(PROBE.y / TILE) * s.tiles.cols + Math.floor(PROBE.x / TILE)] : s.lights.map((_, i) => i);
  return s;
}
