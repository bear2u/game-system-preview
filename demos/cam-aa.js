import * as D from '../src/engine/draw.js';
import { fenceScene, blitCov, card, tag } from '../src/engine/cam-b-aa.js';
import { rasterize, fxaa, edgeError, flickerCount, POINT, MSAA4, SUPER } from '../src/core/cam-b.js';

// 60x45 작은 화면(지붕, 가는 전선, 가는 기둥)을 4배로 확대해 세 방식을 나란히 둔다.
// → 를 누르는 동안 카메라가 프레임마다 0.1px씩 옆으로 가고, 밝기가 0.5 이상 튄 픽셀을 깜빡임으로 센다.
const LW = 60, LH = 45, SC = 4, PW = LW * SC, PAN = 0.1;

function render(mode, pan) {
  const sc = fenceScene(pan);
  if (mode === 'msaa') return rasterize(LW, LH, sc, MSAA4);
  const one = rasterize(LW, LH, sc, POINT);
  return mode === 'fxaa' ? fxaa(one, LW, LH) : one;
}
const COST = { none: '샘플 1개', msaa: '덮임 샘플 4개', fxaa: '샘플 1개 + 화면 후처리' };

export default {
  id: 'cam-aa',
  keys: ['right'],
  frames: 150,
  panelW: PW,
  variants: [
    { label: '없음', color: D.C.off, params: { mode: 'none', sub: '계단·끊긴 선' } },
    { label: 'MSAA', color: D.C.on, params: { mode: 'msaa', sub: '덮임을 4점으로' } },
    { label: 'FXAA', color: D.C.info, params: { mode: 'fxaa', sub: '완성 화면 경계 흐림' } },
  ],
  input: (f) => ({ right: f >= 40 && f < 146 }),
  init: ({ params }) => {
    const s = { pan: 0, img: render(params.mode, 0), flick: 0 };
    s.err = edgeError(s.img, rasterize(LW, LH, fenceScene(0), SUPER));
    return s;
  },
  update(s, inp, { params }) {
    if (!inp.right) return;
    s.pan += PAN;
    const next = render(params.mode, s.pan);
    s.flick += flickerCount(s.img, next);
    s.img = next;
    s.err = edgeError(s.img, rasterize(LW, LH, fenceScene(s.pan), SUPER));
  },
  trace: (s) => ({ err: Math.round(s.err * 100), flick: s.flick }),
  draw(ctx, s, { params }) {
    blitCov(ctx, s.img, LW, LH, 0, 0, SC);
    card(ctx, `경계 오차 ${Math.round(s.err * 100)}%`, 8, 138, s.err < 0.2 ? D.C.on : D.C.off);
    card(ctx, `깜빡임 누적 ${s.flick}번`, 8, 154, s.flick < 100 ? D.C.on : D.C.off);
    card(ctx, COST[params.mode], 8, 170, D.C.info);
    D.text(ctx, params.sub, 58, 12, { size: 10, color: D.C.white, bg: 'rgba(27,31,39,0.7)' });
    tag(ctx, '시뮬레이션', PW, 30);
  },
};
