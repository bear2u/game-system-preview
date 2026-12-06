import * as D from '../src/engine/draw.js';
import { pix, blit } from '../src/engine/mat-b-px.js';
import { visiblePages, createPageCache, requestPages, hash2 } from '../src/core/mat-b.js';

// 거대한 지형 텍스처(작은 지도로 표시)를 8x4 = 32페이지로 나눈다. 페이지 하나 = 4MB라고 둔다.
const MX = 8, MY = 30, TS = 4, TW = 48, TH = 24; // 지도: 48x24 칸을 4배 → 192x96px
const PAGE = 24, COLS = 8, ROWS = 4, MB = 4, CAP = 12, BUDGET = 48;
const VW = 44, VH = 34; // 카메라가 보는 범위 (지도 위 px)
const smooth = (t) => t * t * (3 - 2 * t);
function noise(x, y) {
  const gx = x / 8, gy = y / 8, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = smooth(gx - x0), fy = smooth(gy - y0);
  const h = (i, j) => hash2(i, j, 31);
  return (h(x0, y0) * (1 - fx) + h(x0 + 1, y0) * fx) * (1 - fy) + (h(x0, y0 + 1) * (1 - fx) + h(x0 + 1, y0 + 1) * fx) * fy;
}
const terrain = (x, y) => { const v = noise(x, y) * 0.8 + hash2(x, y, 2) * 0.12; return v < 0.33 ? '#4f7fb8' : v < 0.4 ? '#e3cf96' : v < 0.66 ? '#6cb04a' : v < 0.74 ? '#4e8a38' : '#8d8478'; };
const view = (f) => {
  const t = (f / 210) * Math.PI * 2;
  return { x: Math.round(8 + (192 - VW - 16) * (0.5 - 0.5 * Math.cos(t * 0.75))), y: Math.round(4 + (96 - VH - 8) * (0.5 - 0.5 * Math.cos(t * 1.5))), w: VW, h: VH };
};

function step(s, frame, params) {
  s.view = view(frame);
  s.need = visiblePages(s.view, PAGE, COLS, ROWS);
  if (params.virtual) {
    const r = requestPages(s.cache, s.need, frame);
    for (const p of r.loaded) s.loadedAt[p] = frame;
    s.loads += r.loaded.length; s.evicts += r.evicted.length;
  }
}

export default {
  id: 'mat-virtual-texture',
  keys: [],
  frames: 210,
  variants: [
    { label: '개념', color: D.C.off, sub: '텍스처 전체(32페이지)를 통째로 올림', params: { virtual: false } },
    { label: '개념', color: D.C.on, sub: '보이는 페이지만 그때그때 올림', params: { virtual: true } },
  ],
  init: ({ params }) => {
    const s = { cache: createPageCache(CAP), loadedAt: {}, loads: 0, evicts: 0, f: 0 };
    step(s, 0, params);
    return s;
  },
  update(s, inp, { frame, params }) { s.f = frame; step(s, frame, params); },
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#eef1f5'; ctx.fillRect(0, 0, 320, 180);
    blit(ctx, pix('vt-map', TW, TH, terrain), MX, MY, TS);
    // 페이지 격자와 화면에 필요한 페이지
    for (const p of s.need) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(MX + (p % COLS) * PAGE, MY + Math.floor(p / COLS) * PAGE, PAGE, PAGE); }
    ctx.strokeStyle = 'rgba(27,31,39,0.35)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 0; c <= COLS; c++) { ctx.moveTo(MX + c * PAGE + 0.5, MY); ctx.lineTo(MX + c * PAGE + 0.5, MY + ROWS * PAGE); }
    for (let r = 0; r <= ROWS; r++) { ctx.moveTo(MX, MY + r * PAGE + 0.5); ctx.lineTo(MX + COLS * PAGE, MY + r * PAGE + 0.5); }
    ctx.stroke();
    if (params.virtual) for (const [p, t] of Object.entries(s.loadedAt)) {
      if (s.f - t > 14) continue;
      ctx.strokeStyle = D.C.accent; ctx.lineWidth = 3;
      ctx.strokeRect(MX + (p % COLS) * PAGE + 2, MY + Math.floor(p / COLS) * PAGE + 2, PAGE - 4, PAGE - 4);
    }
    ctx.strokeStyle = D.C.ink; ctx.lineWidth = 2; ctx.strokeRect(MX + s.view.x, MY + s.view.y, s.view.w, s.view.h); ctx.lineWidth = 1;
    D.text(ctx, '카메라 화면', MX + s.view.x + 2, MY + s.view.y - 6, { size: 8, color: D.C.white, bg: D.C.ink });
    D.text(ctx, `지형 텍스처 ${COLS}x${ROWS} = ${COLS * ROWS}페이지`, MX, 138, { size: 9, color: D.C.ink });
    // GPU 메모리 칸 (32칸)
    const gx = 212, gy = 42, cs = 12;
    D.text(ctx, 'GPU 메모리', gx, gy - 9, { size: 9, color: D.C.ink });
    const resident = params.virtual ? [...s.cache.pages.keys()] : Array.from({ length: 32 }, (_, i) => i);
    for (let i = 0; i < 32; i++) {
      const x = gx + (i % 8) * cs, y = gy + Math.floor(i / 8) * cs;
      const p = resident[i];
      ctx.fillStyle = p === undefined ? '#d9dee6' : params.virtual ? D.C.on : D.C.off;
      ctx.fillRect(x, y, cs - 2, cs - 2);
      if (p !== undefined && params.virtual && s.f - s.loadedAt[p] <= 14) { ctx.strokeStyle = D.C.accent; ctx.lineWidth = 2; ctx.strokeRect(x, y, cs - 2, cs - 2); ctx.lineWidth = 1; }
    }
    const used = resident.length * MB;
    D.bar(ctx, gx, 100, 94, 7, used / (32 * MB), used > BUDGET ? D.C.off : D.C.on);
    ctx.fillStyle = D.C.ink; ctx.fillRect(gx + (BUDGET / (32 * MB)) * 94, 96, 2, 15);
    D.text(ctx, `${used}MB / 예산 ${BUDGET}MB`, gx, 120, { size: 10, color: D.C.white, bg: used > BUDGET ? D.C.off : D.C.on });
    if (params.virtual) D.text(ctx, `불러옴 ${s.loads} · 내보냄 ${s.evicts}`, gx, 138, { size: 9, color: D.C.ink });
    else D.text(ctx, '안 보이는 곳도 전부 상주', gx, 138, { size: 9, color: D.C.ink });
    D.text(ctx, `지금 화면에 필요한 페이지 ${s.need.length}개`, 8, 160, { size: 10, color: D.C.white, bg: D.C.ink });
  },
};
