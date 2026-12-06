import * as D from '../src/engine/draw.js';
import { postFx, walk, walkInput, card, tag, W, H } from '../src/engine/cam-b-scene.js';
import { vignette, vignetteFactor } from '../src/core/cam-b.js';

// 같은 장면의 픽셀 밝기에 중심 거리로 정한 계수를 곱한다. 주인공이 가장자리로 걸어가면 함께 어두워진다.
const S = 0.65;

export default {
  id: 'cam-vignette',
  keys: ['right', 'left'],
  frames: 240,
  variants: [
    { label: 'OFF', sub: '화면 전체가 같은 밝기', params: { s: 0 } },
    { label: 'ON', sub: '가장자리·모서리가 어두워짐', params: { s: S } },
  ],
  input: (f) => walkInput(f, 10, 120, 136, 236),
  init: () => ({ heroX: 160, flip: false }),
  update(s, inp) { walk(s, inp, 1.4, 40, 300); },
  draw(ctx, s, { assets, params }) {
    postFx(ctx, assets, s, { mode: 'day', poles: false }, (buf) => vignette(buf, params.s));
    const pct = (v) => `${Math.round(v * 100)}%`;
    card(ctx, `모서리 밝기 ${pct(vignetteFactor(0, 0, W, H, params.s))}`, 8, 154, params.s ? D.C.off : D.C.on);
    card(ctx, `주인공 자리 ${pct(vignetteFactor(s.heroX, 126, W, H, params.s))}`, 8, 170, params.s ? D.C.info : D.C.on);
    D.text(ctx, '+', W / 2, H / 2, { size: 12, color: D.C.white, align: 'center' });
    tag(ctx, '가운데(+) 100%');
  },
};
