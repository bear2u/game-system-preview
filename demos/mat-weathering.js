import * as D from '../src/engine/draw.js';
import { pix, blit, card } from '../src/engine/mat-b-px.js';
import { solidGrid, weatherAt, WEATHER, hash2 } from '../src/core/mat-b.js';

// 4px 칸 80x45 격자. 땅(y 35~) 위에 페인트 칠한 금속 상자들
const W = 80, H = 45, S = 4;
const GROUND = { x: 0, y: 35, w: W, h: 10 };
const BOXES = [{ x: 10, y: 20, w: 20, h: 15 }, { x: 15, y: 11, w: 10, h: 9 }, { x: 48, y: 24, w: 18, h: 11 }];
const DROP = { x: 52, w: 9, h: 8 }; // 중간에 떨어져 내려앉는 상자
const LAND_Y = 24 - DROP.h;
const DROP_AT = 120;
const R = 3, JIT = 0.12;
const ageAt = (f) => Math.min(1, Math.floor(f / 10) / 10);

const PAINT = ['#3e6fb0', '#335d96'];
const BARE = '#d6d9de', GRIME = '#3b2d20';
const DIRT = ['#8a5a3b', '#7d5034'];
const mix = (a, b, k) => {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return A.map((v, i) => Math.round(v + (B[i] - v) * k));
};
const RUST = '#8a5a3b';

function dropY(f) {
  if (f < DROP_AT) return -40;
  const t = (f - DROP_AT) / 2;
  return Math.min(LAND_Y, -DROP.h + Math.round(t * t * 0.18));
}

export default {
  id: 'mat-weathering',
  keys: [],
  frames: 220,
  variants: [
    { label: 'OFF', sub: '전체를 똑같이 낡게 칠함', params: { mask: false } },
    { label: 'ON', sub: '노출 마스크: 모서리 벗겨짐·구석 때', params: { mask: true } },
  ],
  init: () => ({ age: 0, dy: -40, landed: false, wear: 0, grime: 0, f: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    s.age = ageAt(frame);
    s.dy = dropY(frame);
    if (!s.landed && s.dy === LAND_Y) { s.landed = true; D.popup(s, params.mask ? '내려앉음 → 마스크 다시 계산' : '내려앉음 (색은 그대로)', 230, 40, D.C.ink, 70); }
  },
  draw(ctx, s, { params }) {
    const rects = [GROUND, ...BOXES, ...(s.landed ? [{ ...DROP, y: LAND_Y }] : [])];
    const key = `w-${params.mask}-${s.age}-${s.landed}`;
    const g = solidGrid(W, H, rects);
    const inBox = (x, y) => [...BOXES, ...(s.landed ? [{ ...DROP, y: LAND_Y }] : [])].some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
    let wear = 0, grime = 0;
    const cv = pix(key, W, H, (x, y) => {
      if (!g.cells[y * W + x]) return null;
      const box = inBox(x, y);
      const base = box ? PAINT[hash2(x, y, 5) < 0.25 ? 1 : 0] : DIRT[hash2(x, y, 2) < 0.2 ? 1 : 0];
      if (!params.mask) return box ? mix(base, RUST, s.age * 0.45) : base;
      const m = weatherAt(g, x, y, { r: R, age: s.age, jitter: JIT });
      if (m === WEATHER.wear && box) { wear++; return BARE; }
      if (m === WEATHER.grime) { grime++; return GRIME; }
      return base;
    });
    if (cv.counts === undefined) cv.counts = { wear, grime };
    D.background(ctx, { hills: false, pit: false });
    blit(ctx, cv, 0, 0, S);
    // 떨어지는 상자 (공중에서는 따로 그린다)
    if (!s.landed && s.dy > -DROP.h) {
      const fg = solidGrid(DROP.w + 2 * R, DROP.h + 2 * R, [{ x: R, y: R, w: DROP.w, h: DROP.h }]);
      const fcv = pix(`drop-${params.mask}-${s.age}`, DROP.w, DROP.h, (x, y) => {
        if (!params.mask) return mix(PAINT[0], RUST, s.age * 0.45);
        return weatherAt(fg, x + R, y + R, { r: R, age: s.age, jitter: JIT }) === WEATHER.wear ? BARE : PAINT[0];
      });
      blit(ctx, fcv, DROP.x * S, s.dy * S, S);
    }
    D.bar(ctx, 10, 34, 60, 6, s.age, D.C.accent, `낡음 ${Math.round(s.age * 100)}%`);
    if (params.mask) card(ctx, `모서리 벗겨짐 ${cv.counts.wear}칸 · 구석 때 ${cv.counts.grime}칸`, 8, 52, true);
    else card(ctx, '모서리·윗면·구석이 모두 같은 색', 8, 52, false);
    D.drawPopups(ctx, s);
  },
};
