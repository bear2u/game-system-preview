import * as D from '../src/engine/draw.js';
import { postFx, walk, walkInput, card, tag } from '../src/engine/cam-b-scene.js';
import { grain, grainAmp } from '../src/core/cam-b.js';

// 밤 장면. ON은 점선 창 안에 3px 알갱이 노이즈를 더한다. 노이즈는 10프레임마다 바뀌고, 어두울수록 진폭이 크다.
const AMOUNT = 64, CELL = 3, EVERY = 10;
const REGION = { x0: 117, y0: 36, x1: 291, y1: 141 };
const DARK = 20, LIGHT = 245;

export default {
  id: 'cam-grain',
  keys: ['right', 'left'],
  frames: 160,
  variants: [
    { label: 'OFF', sub: '매끈한 밤 화면', params: { amount: 0 } },
    { label: 'ON', sub: '어두운 곳일수록 지글거림', params: { amount: AMOUNT } },
  ],
  input: (f) => walkInput(f, 8, 72, 86, 150),
  init: () => ({ heroX: 150, flip: false }),
  update(s, inp) { walk(s, inp, 1.4, 110, 290); },
  draw(ctx, s, { assets, params, frame }) {
    const seed = 1 + Math.floor(frame / EVERY);
    postFx(ctx, assets, s, { mode: 'night', poles: false, lamps: [130, 200, 270] },
      (buf) => grain(buf, params.amount, seed, { cell: CELL, region: REGION }));
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.setLineDash([4, 3]);
    ctx.strokeRect(REGION.x0 + 0.5, REGION.y0 + 0.5, REGION.x1 - REGION.x0 - 1, REGION.y1 - REGION.y0 - 1);
    ctx.setLineDash([]);
    D.text(ctx, '노이즈 적용 창', REGION.x0 + 4, REGION.y0 + 9, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.72)' });
    const on = params.amount > 0;
    card(ctx, `어두운 하늘 ±${Math.round(grainAmp(DARK, params.amount))}`, 8, 154, on ? D.C.off : D.C.on);
    card(ctx, `밝은 등불 ±${Math.round(grainAmp(LIGHT, params.amount))}`, 8, 170, on ? D.C.info : D.C.on);
    tag(ctx, `${EVERY}프레임마다 새 노이즈`);
  },
};
