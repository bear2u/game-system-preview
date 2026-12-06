import { compositePixel, to8bit } from '../src/core/geo.js';
import * as D from '../src/engine/draw.js';
import { tag, card, blitRGB } from '../src/engine/geo-ui.js';

const W = 72, H = 56, S = 2, OX = 8, OY = 28;
const BG = [0.9, 0.9, 0.9];
const GLASS = [
  { name: '빨강', css: '#e5484d', color: [0.95, 0.25, 0.25], a: 0.55, z: 3, r: { x0: 4, y0: 4, x1: 40, y1: 34 } },
  { name: '초록', css: '#30a46c', color: [0.2, 0.85, 0.3], a: 0.55, z: 2, r: { x0: 22, y0: 14, x1: 58, y1: 46 } },
  { name: '파랑', css: '#3e63dd', color: [0.25, 0.4, 0.95], a: 0.55, z: 1, r: { x0: 12, y0: 24, x1: 48, y1: 52 } },
];
const PERMS = [[0, 1, 2], [2, 1, 0], [1, 0, 2], [2, 0, 1], [0, 2, 1], [1, 2, 0]];
const STEP = 40;
const CENTER = { x: 31, y: 29 }; // 세 장이 모두 겹치는 칸
const inside = (r, x, y) => x >= r.x0 && x < r.x1 && y >= r.y0 && y < r.y1;
const rgbCss = (c) => `rgb(${to8bit(c).join(',')})`;

function render(order, mode) {
  const buf = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const checker = ((x >> 2) + (y >> 2)) % 2 ? 0.82 : 0.95;
    const bg = [checker, checker, checker];
    const layers = order.map((i) => GLASS[i]).filter((L) => inside(L.r, x, y));
    const c = compositePixel(bg, layers, mode);
    buf.set(c, (y * W + x) * 3);
  }
  return buf;
}

export default {
  id: 'geo-oit',
  keys: ['순서 바꿈'],
  frames: STEP * PERMS.length,
  variants: [
    { label: 'OFF', sub: '정렬 안 한 알파 블렌딩', params: { mode: 'over' } },
    { label: 'ON', sub: '가중 합 OIT(순서 독립)', params: { mode: 'wboit' } },
  ],
  input: (f) => ({ '순서 바꿈': f >= STEP && f % STEP < 8 }),
  init: ({ params }) => {
    const s = { k: 0, history: [], cache: new Map() };
    s.history.push(compositePixel(BG, PERMS[0].map((i) => GLASS[i]), params.mode));
    return s;
  },
  update(s, inp, { frame, params }) {
    const k = Math.min(PERMS.length - 1, Math.floor((frame + 1) / STEP));
    if (k !== s.k) { s.k = k; s.history.push(compositePixel(BG, PERMS[k].map((i) => GLASS[i]), params.mode)); }
  },
  draw(ctx, s, { params }) {
    ctx.fillStyle = '#eef1f5'; ctx.fillRect(0, 0, 320, 180);
    const order = PERMS[s.k];
    const key = `${params.mode}${order.join('')}`;
    if (!s.cache.has(key)) s.cache.set(key, render(order, params.mode));
    blitRGB(ctx, s.cache.get(key), W, H, OX, OY, S);
    // 가운데 픽셀 표시
    const cx = OX + (CENTER.x + 0.5) * S, cy = OY + (CENTER.y + 0.5) * S;
    ctx.strokeStyle = D.C.ink; ctx.lineWidth = 2; ctx.strokeRect(cx - 5, cy - 5, 10, 10); ctx.lineWidth = 1;
    // 깊이 라벨
    for (const L of GLASS) D.text(ctx, `${L.name} z${L.z}`, OX + L.r.x0 * S + 2, OY + L.r.y0 * S + 6, { size: 8, color: D.C.white, bg: L.css, pad: 2 });
    D.text(ctx, 'z 작을수록 가까움', OX, OY + H * S + 9, { size: 8, color: '#4a5568' });
    // 오른쪽: 그린 순서와 가운데 픽셀 값
    const RX = 162;
    D.text(ctx, '그린 순서', RX, 32, { size: 9, color: '#4a5568' });
    order.forEach((i, n) => D.text(ctx, `${n + 1}.${GLASS[i].name}`, RX + n * 50, 47, { size: 10, color: D.C.white, bg: GLASS[i].css }));
    const now = s.history.at(-1);
    D.text(ctx, '가운데 픽셀', RX, 66, { size: 9, color: '#4a5568' });
    ctx.fillStyle = rgbCss(now); ctx.fillRect(RX, 74, 22, 16); ctx.strokeStyle = D.C.ink; ctx.strokeRect(RX, 74, 22, 16);
    D.text(ctx, `(${to8bit(now).join(', ')})`, RX + 28, 82, { size: 10 });
    // 지금까지 순서별 결과 칸
    D.text(ctx, `순서 ${s.history.length}가지의 결과`, RX, 102, { size: 9, color: '#4a5568' });
    s.history.forEach((c, n) => { ctx.fillStyle = rgbCss(c); ctx.fillRect(RX + n * 24, 110, 20, 16); ctx.strokeStyle = D.C.ink; ctx.strokeRect(RX + n * 24, 110, 20, 16); });
    const distinct = new Set(s.history.map((c) => to8bit(c).join(','))).size;
    const sorted = compositePixel(BG, GLASS, 'sorted');
    const err = Math.max(...to8bit(now).map((v, k) => Math.abs(v - to8bit(sorted)[k])));
    card(ctx, `서로 다른 색 ${distinct}개`, RX, 140, distinct === 1);
    card(ctx, `정답(먼 것부터)과 차이 ${err}/255`, RX, 156, err === 0 ? true : params.mode === 'wboit' ? null : false);
    tag(ctx, '2D 시뮬레이션', 320, 172);
  },
};
