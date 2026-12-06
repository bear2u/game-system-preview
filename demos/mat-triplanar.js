import * as D from '../src/engine/draw.js';
import { pix, blit, arrow } from '../src/engine/mat-b-px.js';
import { triplanarWeights, hash2 } from '../src/core/mat-b.js';

// 바위 절벽 단면(160x90 텍셀, 2배). 1D 돌띠 무늬를 위(x)와 옆(y)에서 찍는다.
const W = 160, H = 90, S = 2, SHARP = 4;
const box = (x, y, x0, y0, x1, y1, r) => {
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hx = (x1 - x0) / 2 - r, hy = (y1 - y0) / 2 - r;
  const qx = Math.abs(x - cx) - hx, qy = Math.abs(y - cy) - hy;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
};
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
const sdf = (x, y) => smin(smin(box(x, y, 26, 22, 96, 120, 10), Math.hypot(x - 118, y - 58) - 24, 10), 80 - y + 200 * 0, 8);
const normal = (x, y) => {
  const nx = sdf(x + 0.5, y) - sdf(x - 0.5, y), ny = sdf(x, y + 0.5) - sdf(x, y - 0.5), l = Math.hypot(nx, ny) || 1;
  return { x: nx / l, y: ny / l };
};
// 1D 돌띠 무늬: 6텍셀마다 한 조각, 조각마다 색이 다르고 사이에 틈
const BAND = ['#b49a7c', '#9c8468', '#c7b08e', '#a58c6c'];
const band = (c) => (((Math.floor(c) % 6) + 6) % 6 === 0 ? '#5a4a3a' : BAND[Math.floor(hash2(Math.floor(c / 6), 0, 3) * 4)]);
const mixHex = (a, b, k) => {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return A.map((v, i) => Math.round(v + (B[i] - v) * k));
};

// 탐침 경로: 중심에서 위쪽 반원으로 광선을 쏴 겉면을 찾는다
const C0 = { x: 74, y: 78 };
function surfaceAt(a) {
  const dx = Math.cos(a), dy = -Math.sin(a);
  let t = 0;
  for (let i = 0; i < 200 && sdf(C0.x + dx * t, C0.y + dy * t) < 0; i++) t += 0.5;
  return { x: C0.x + dx * t, y: C0.y + dy * t };
}

export default {
  id: 'mat-triplanar',
  keys: [],
  frames: 200,
  variants: [
    { label: '개념', color: D.C.off, sub: '위에서만 찍기: 벽에서 무늬가 늘어남', params: { tri: false } },
    { label: '개념', color: D.C.on, sub: '트라이플래너: 법선 따라 위·옆 섞기', params: { tri: true } },
  ],
  init: () => ({ a: Math.PI * 0.95 }),
  update(s, inp, { frame }) {
    s.a = Math.PI * (0.95 - 0.9 * Math.min(1, frame / 190));
  },
  draw(ctx, s, { params }) {
    const cv = pix(`tri-${params.tri}`, W, H, (x, y) => {
      const px = x + 0.5, py = y + 0.5, d = sdf(px, py);
      if (d > 0) return null;
      if (!params.tri) return band(px); // 위에서 찍기: x만 쓴다
      const n = normal(px, py), w = triplanarWeights(n.x, n.y, SHARP);
      return mixHex(band(px), band(py), w.side);
    });
    D.background(ctx, { hills: false, pit: false });
    blit(ctx, cv, 0, 0, S);
    // 탐침: 겉면 한 점의 법선과 두 투영 비중
    const p = surfaceAt(s.a), n = normal(p.x, p.y), w = triplanarWeights(n.x, n.y, SHARP);
    const X = p.x * S, Y = p.y * S;
    arrow(ctx, X, Y, X + n.x * 26, Y + n.y * 26, D.C.ink);
    ctx.fillStyle = D.C.ink; ctx.beginPath(); ctx.arc(X, Y, 3, 0, 7); ctx.fill();
    const msg = params.tri ? `위 투영 ${Math.round(w.top * 100)}% · 옆 투영 ${Math.round(w.side * 100)}%` : '위 투영 100% (경사 무시)';
    D.text(ctx, msg, 312, 34, { size: 10, color: D.C.white, bg: params.tri ? D.C.on : D.C.off, align: 'right' });
    D.text(ctx, params.tri ? '벽에서도 조각 크기가 고름' : '벽에서는 같은 텍셀이 세로로 늘어남', 312, 52, { size: 9, color: D.C.white, bg: D.C.ink, align: 'right' });
  },
};
