import * as D from '../src/engine/draw.js';
import { WATER, H, initActors, stepActors, drawWorld, drawWaterBase, drawWaterTop, buffer, tag, card } from '../src/engine/refl-scene.js';
import { glossyRadius } from '../src/core/refl.js';

const PW = 240;
const SHIFT = -40; // 320 폭 장면을 240 폭 패널 가운데로
const M = 14; // 흐림이 가장자리에서 투명하게 빠지지 않도록 버퍼에 두는 여백
const BAND = 4;
const DEPTH = H - WATER;

// 수면 아래로 뒤집은 장면을 버퍼에 그린다. 버퍼 줄 r = 패널 줄 WATER + r - M
function mirroredBuffer(s, assets, index) {
  const { canvas, ctx } = buffer(`gl${index}`, PW + 2 * M, DEPTH + 2 * M);
  ctx.translate(SHIFT + M, WATER + M);
  ctx.scale(1, -1);
  drawWorld(ctx, s, assets, { w: 340 });
  return canvas;
}

export default {
  id: 'refl-glossy',
  keys: ['left', 'right', 'jump'],
  frames: 170,
  panelW: PW,
  variants: [
    { label: '거울', color: D.C.info, sub: '거칠기 0', params: { rough: 0 } },
    { label: '광택', color: D.C.on, sub: '거칠기 0.3', params: { rough: 0.3 } },
    { label: '광택', color: D.C.accent, sub: '거칠기 0.7', params: { rough: 0.7 } },
  ],
  input: (f) => ({ right: f >= 10 && f < 60, left: f >= 95 && f < 145, jump: (f >= 30 && f < 42) || (f >= 115 && f < 127) }),
  init: () => initActors(),
  update(s, inp, { frame }) { stepActors(s, inp, frame); },
  draw(ctx, s, { assets, params, index }) {
    ctx.save(); ctx.translate(SHIFT, 0); drawWorld(ctx, s, assets, { w: 340 }); ctx.restore();
    drawWaterBase(ctx, PW);
    const src = mirroredBuffer(s, assets, index);
    // 줄 띠마다 깊이에 맞는 반경으로 실제로 흐린 사본에서 잘라 붙인다
    const blurred = new Map();
    const levelAt = (r) => Math.round(r * 2) / 2;
    ctx.save(); ctx.globalAlpha = 0.8;
    for (let y0 = 0; y0 < DEPTH; y0 += BAND) {
      const r = levelAt(glossyRadius(params.rough, y0 + BAND / 2));
      let img = src;
      if (r > 0) {
        if (!blurred.has(r)) {
          const b = buffer(`gl${index}-${r}`, src.width, src.height);
          b.ctx.filter = `blur(${r}px)`;
          b.ctx.drawImage(src, 0, 0);
          blurred.set(r, b.canvas);
        }
        img = blurred.get(r);
      }
      const h = Math.min(BAND, DEPTH - y0);
      ctx.drawImage(img, M, M + y0, PW, h, 0, WATER + y0, PW, h);
    }
    ctx.restore();
    drawWaterTop(ctx, PW);
    const near = glossyRadius(params.rough, 8), far = glossyRadius(params.rough, DEPTH);
    card(ctx, `흐림 반경: 수면 근처 ${near.toFixed(1)}px`, 6, 146, params.rough ? D.C.on : D.C.info);
    card(ctx, `→ 아래 끝(먼 곳) ${far.toFixed(1)}px`, 6, 161, params.rough ? D.C.on : D.C.info);
    tag(ctx, '2D 시뮬레이션', PW);
  },
};
