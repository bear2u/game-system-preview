import * as D from '../src/engine/draw.js';
import { fenceScene, blitCov, card, tag } from '../src/engine/cam-b-aa.js';
import { rasterize, flickerCount, POINT, SUPER } from '../src/core/cam-b.js';

// 80x45 작은 화면에 지붕, 가는 전선(0.44px), 가는 기둥(0.6px)을 그리고 4배로 확대한다.
// → 를 누르는 동안 카메라가 프레임마다 0.1px씩 옆으로 간다. 밝기가 0.5 이상 튄 픽셀을 깜빡임으로 센다.
const LW = 80, LH = 45, SC = 4, PAN = 0.1;

export default {
  id: 'cam-stability',
  keys: ['right'],
  frames: 150,
  variants: [
    { label: 'OFF', sub: '픽셀마다 1점만 봄: 지글거림', params: { samples: POINT } },
    { label: 'ON', sub: '픽셀 면적을 64점으로 평균: 차분함', params: { samples: SUPER } },
  ],
  input: (f) => ({ right: f >= 12 && f < 148 }),
  init: ({ params }) => ({ pan: 0, cur: rasterize(LW, LH, fenceScene(0), params.samples), flick: 0, total: 0, mask: null }),
  update(s, inp, { params }) {
    if (!inp.right) { s.flick = 0; s.mask = null; return; }
    s.pan += PAN;
    const next = rasterize(LW, LH, fenceScene(s.pan), params.samples);
    s.flick = flickerCount(s.cur, next);
    s.total += s.flick;
    s.mask = s.flick ? next.map((v, i) => (Math.abs(v - s.cur[i]) >= 0.5 ? 1 : 0)) : null;
    s.cur = next;
  },
  trace: (s) => ({ flick: s.flick, total: s.total }),
  draw(ctx, s, { params }) {
    blitCov(ctx, s.cur, LW, LH, 0, 0, SC);
    if (s.mask) {
      ctx.strokeStyle = D.C.off; ctx.lineWidth = 1.5;
      for (let i = 0; i < s.mask.length; i++) if (s.mask[i]) ctx.strokeRect((i % LW) * SC + 0.75, Math.floor(i / LW) * SC + 0.75, SC - 1.5, SC - 1.5);
      ctx.lineWidth = 1;
    }
    const on = params.samples.length > 1;
    card(ctx, `이번 프레임 깜빡임 ${s.flick}픽셀`, 8, 154, on ? D.C.on : D.C.off);
    card(ctx, `누적 ${s.total}번`, 8, 170, on ? D.C.on : D.C.off);
    tag(ctx, '시뮬레이션 · 빨간 칸 = 깜빡인 픽셀', 320);
  },
};
