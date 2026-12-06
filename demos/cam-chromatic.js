import * as D from '../src/engine/draw.js';
import { postFx, inset, walk, walkInput, card, tag, W, H } from '../src/engine/cam-b-scene.js';
import { chromatic, chromaticOffset } from '../src/core/cam-b.js';

// 같은 장면을 그린 뒤 픽셀 단위로 R은 바깥, B는 안쪽으로 민다. 가운데는 그대로, 가장자리일수록 많이 어긋난다.
const K = 0.035;

export default {
  id: 'cam-chromatic',
  keys: ['right', 'left'],
  frames: 260,
  variants: [
    { label: 'OFF', sub: '색 채널이 정확히 겹침', params: { k: 0 } },
    { label: 'ON', sub: '가장자리일수록 R/B가 어긋남', params: { k: K } },
  ],
  input: (f) => walkInput(f, 10, 130, 150, 258),
  init: () => ({ heroX: 160, flip: false }),
  update(s, inp) { walk(s, inp, 1.4, 40, 300); },
  trace: (s) => ({ x: Math.round(s.heroX) }),
  draw(ctx, s, { assets, params }) {
    postFx(ctx, assets, s, { mode: 'day' }, (buf) => chromatic(buf, params.k));
    inset(ctx, 282, 44, 30, 30, 118, 26, 2.6, '오른쪽 끝 확대');
    const edge = chromaticOffset(W - 1, H / 2, W, H, params.k);
    const hero = chromaticOffset(s.heroX, 126, W, H, params.k);
    card(ctx, `가장자리 어긋남 ${edge.toFixed(1)}px`, 8, 154, params.k ? D.C.off : D.C.on);
    card(ctx, `주인공 자리 ${hero.toFixed(1)}px`, 8, 170, params.k ? D.C.info : D.C.on);
    tag(ctx, '가운데 0px');
  },
};
