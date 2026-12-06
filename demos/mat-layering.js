import * as D from '../src/engine/draw.js';
import { pix, blit, card } from '../src/engine/mat-b-px.js';
import { cobbleHeights, layerWeight } from '../src/core/mat-b.js';

// 자갈 돌벽(160x90 텍셀, 2배) 위에 이끼 재질을 섞는다. 두 화면은 이끼 양이 같고 섞는 규칙만 다르다.
const W = 160, H = 90, S = 2;
const stone = cobbleHeights(W, H, 15, 21);
const amountAt = (f) => Math.min(0.9, Math.floor(Math.max(0, f - 10) / 20) / 10);
const STONE = (h) => (h < 0.12 ? [70, 66, 60] : h < 0.45 ? [125, 122, 114] : h < 0.75 ? [151, 147, 138] : [172, 168, 158]);
const MOSS = (h) => (h < 0.3 ? [62, 104, 34] : [96, 146, 52]);
const lerp = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));

// 틈(높이 < 0.2)과 돌 윗면(높이 > 0.7)의 평균 이끼 비율
function coverage(mode, amount) {
  let c = 0, cn = 0, t = 0, tn = 0;
  for (const h of stone.h) {
    const w = layerWeight(h, amount, { mode });
    if (h < 0.2) { c += w; cn++; } else if (h > 0.7) { t += w; tn++; }
  }
  return { crevice: c / cn, top: t / tn };
}

export default {
  id: 'mat-layering',
  keys: [],
  frames: 210,
  variants: [
    { label: 'OFF', sub: '선형: 전체에 같은 비율로 섞음', params: { mode: 'linear' } },
    { label: 'ON', sub: '높이 기반: 낮은 틈부터 이끼', params: { mode: 'height' } },
  ],
  init: ({ params }) => ({ amount: 0, cov: coverage(params.mode, 0) }),
  update(s, inp, { frame, params }) {
    const a = amountAt(frame);
    if (a !== s.amount) { s.amount = a; s.cov = coverage(params.mode, a); }
  },
  draw(ctx, s, { params }) {
    const a = s.amount;
    const cv = pix(`layer-${params.mode}-${a}`, W, H, (x, y) => {
      const h = stone.h[y * W + x];
      const w = layerWeight(h, a, { mode: params.mode });
      // 섞는 비율은 4단계로 끊어 GIF 색 수를 줄인다
      return lerp(STONE(h), MOSS(h), Math.round(w * 4) / 4);
    });
    blit(ctx, cv, 0, 0, S);
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; D.roundRect(ctx, 6, 28, 118, 14, 4); ctx.fill();
    D.bar(ctx, 10, 32, 60, 6, a, D.C.on, `이끼 양 ${Math.round(a * 100)}%`);
    const good = params.mode === 'height';
    card(ctx, `틈 ${Math.round(s.cov.crevice * 100)}% · 돌 위 ${Math.round(s.cov.top * 100)}% 덮임`, 8, 52, good);
  },
};
