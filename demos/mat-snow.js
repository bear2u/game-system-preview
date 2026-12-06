import * as D from '../src/engine/draw.js';
import { pix, blit, card } from '../src/engine/mat-b-px.js';
import { solidGrid, snowAt, slopeAt, isTop, hash2 } from '../src/core/mat-b.js';

// 4px 칸 80x45 격자: 가파른 지붕 집, 완만한 언덕, 처마(판+기둥), 중간에 떨어지는 상자
const W = 80, H = 45, S = 4;
const parts = [];
const ground = { x: 0, y: 35, w: W, h: 10, mat: 'dirt' };
const body = { x: 4, y: 27, w: 13, h: 8, mat: 'wall' };
const roof = [];
for (let x = 3; x <= 17; x++) { const top = 13 + 2 * Math.abs(x - 10); if (top <= 26) roof.push({ x, y: top, w: 1, h: 27 - top, mat: 'roof' }); }
const hill = [];
for (let x = 24; x < 46; x++) { const h = Math.min(Math.floor((x - 24) / 2), Math.floor((45 - x) / 2), 5); if (h > 0) hill.push({ x, y: 35 - h, w: 1, h, mat: 'dirt' }); }
const slab = { x: 52, y: 22, w: 15, h: 1, mat: 'wood' };
const posts = [{ x: 53, y: 23, w: 1, h: 12, mat: 'wood' }, { x: 65, y: 23, w: 1, h: 12, mat: 'wood' }];
const CRATE = { x: 70, w: 7, h: 6, mat: 'crate' };
const CRATE_Y = 35 - CRATE.h, DROP_AT = 100;
parts.push(ground, body, ...roof, ...hill, slab, ...posts);
const MAT = { dirt: ['#7d6a58', '#6f5d4c'], wall: ['#c9a27a', '#bb946c'], roof: ['#9b3d32', '#8a342b'], wood: ['#6b4a2f', '#6b4a2f'], crate: ['#b5824f', '#9c6c3e'] };
const SNOW = '#f4f8ff', SNOW_LO = '#cfdcee';
const MAX = 4, RATE = 28; // 28프레임마다 1칸, 최대 4칸
const depth = (t) => Math.max(0, Math.min(MAX, Math.floor(t / RATE)));
const crateY = (f) => (f < DROP_AT ? -20 : Math.min(CRATE_Y, -CRATE.h + Math.floor(((f - DROP_AT) ** 2) * 0.05)));

function world(landed) {
  const list = landed ? [...parts, { ...CRATE, y: CRATE_Y }] : parts;
  const g = solidGrid(W, H, list);
  const mat = new Array(W * H).fill(null);
  for (const p of list) for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) mat[y * W + x] = p.mat;
  return { g, mat };
}

export default {
  id: 'mat-snow',
  keys: [],
  frames: 230,
  variants: [
    { label: 'OFF', sub: '방향 무시: 모든 면을 하얗게', params: { mask: false } },
    { label: 'ON', sub: '하늘 보는 윗면에만 쌓임', params: { mask: true } },
  ],
  init: () => ({ f: 0, cy: -20, landed: false, landF: 0, stats: { top: 0, under: 0, steep: 0 } }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    s.cy = crateY(frame);
    if (!s.landed && s.cy === CRATE_Y) { s.landed = true; s.landF = frame; D.popup(s, params.mask ? '새 상자: 윗면부터 새로 쌓임' : '새 상자도 통째로 하얘짐', 250, 70, D.C.ink, 60); }
  },
  draw(ctx, s, { params }) {
    const d = depth(s.f - 10), dc = depth(s.f - s.landF - 10);
    const { g, mat } = world(s.landed);
    const stats = { top: 0, under: 0, steep: 0 };
    const cv = pix(`snow-${params.mask}-${d}-${s.landed}-${dc}`, W, H, (x, y) => {
      const m = mat[y * W + x];
      if (m) {
        const base = MAT[m][hash2(x, y, 3) < 0.3 ? 1 : 0];
        if (params.mask) return base;
        // OFF: 방향과 상관없이 모든 칸을 같은 양만큼 하얗게
        const k = (d / MAX) * 0.7;
        const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
        return p(base).map((v) => Math.round(v + (255 - v) * k));
      }
      if (!params.mask) return null;
      // 빈 칸: 아래로 몇 칸 안에 눈 받는 윗면이 있으면 눈
      for (let k = 1; k <= MAX; k++) {
        if (y + k >= H) break;
        if (!isTop(g, x, y + k)) continue;
        const onCrate = mat[(y + k) * W + x] === 'crate';
        const lim = onCrate ? dc : d;
        if (k <= lim && snowAt(g, x, y + k, { maxSlope: 1 })) return k === 1 ? SNOW_LO : SNOW;
        return null;
      }
      return null;
    });
    // 숫자: 윗면 칸 중 눈 받는 칸 / 처마 밑 / 가파른 지붕
    for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
      if (!isTop(g, x, y)) continue;
      const ok = params.mask ? snowAt(g, x, y, { maxSlope: 1 }) && d > 0 : d > 0;
      if (!ok) continue;
      stats.top++;
      if (x > slab.x && x < slab.x + slab.w - 1 && y === 35) stats.under++;
      if (mat[y * W + x] === 'roof' && slopeAt(g, x, y) > 1) stats.steep++;
    }
    D.background(ctx, { hills: false, pit: false });
    ctx.fillStyle = 'rgba(40,60,90,0.25)'; ctx.fillRect(0, 0, 320, 180);
    blit(ctx, cv, 0, 0, S);
    if (!s.landed && s.cy > -CRATE.h) { ctx.fillStyle = MAT.crate[0]; ctx.fillRect(CRATE.x * S, s.cy * S, CRATE.w * S, CRATE.h * S); }
    // 내리는 눈 (몇 개만)
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 22; i++) {
      const x = Math.floor(hash2(i, 0, 8) * 320), y = (Math.floor(hash2(i, 1, 8) * 180) + s.f) % 180;
      ctx.fillRect(x + Math.round(Math.sin((s.f + i * 9) / 14) * 3), y, 2, 2);
    }
    card(ctx, `눈 덮인 칸: 처마 밑 ${stats.under} · 가파른 지붕 ${stats.steep}`, 8, 34, params.mask);
    D.text(ctx, `쌓인 깊이 ${d}칸`, 8, 52, { size: 10, color: D.C.white, bg: D.C.ink });
    D.drawPopups(ctx, s);
  },
};
