import * as D from '../src/engine/draw.js';
import { postFx, walk, walkInput, card, tag, W, H, GROUND } from '../src/engine/cam-b-scene.js';
import { barrel, barrelForward } from '../src/core/cam-b.js';

// 같은 장면의 픽셀을 배럴 왜곡 좌표로 다시 읽는다. 노란 점선은 원래 곧은 선(전선, 땅)의 자리다.
const K = 0.28, WIRE = 57;
const bendAt = (y, k) => Math.abs(barrelForward(0, y, W, H, k)[1] - barrelForward((W - 1) / 2, y, W, H, k)[1]);

export default {
  id: 'cam-distortion',
  keys: ['right', 'left'],
  frames: 240,
  variants: [
    { label: 'OFF', sub: '곧은 선은 곧게', params: { k: 0 } },
    { label: 'ON', sub: '광각 배럴 왜곡: 가장자리가 휨', params: { k: K } },
  ],
  input: (f) => walkInput(f, 10, 120, 136, 236),
  init: () => ({ heroX: 160, flip: false }),
  update(s, inp) { walk(s, inp, 1.4, 40, 300); },
  draw(ctx, s, { assets, params }) {
    postFx(ctx, assets, s, { mode: 'day' }, (buf) => barrel(buf, params.k));
    ctx.strokeStyle = D.C.accent; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
    for (const y of [WIRE, GROUND]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.setLineDash([]); ctx.lineWidth = 1;
    card(ctx, `전선 휨 ${bendAt(WIRE, params.k).toFixed(1)}px`, 112, 154, params.k ? D.C.off : D.C.on);
    card(ctx, `땅 휨 ${bendAt(GROUND, params.k).toFixed(1)}px`, 112, 170, params.k ? D.C.off : D.C.on);
    tag(ctx, '점선 = 원래 곧은 선');
  },
};
