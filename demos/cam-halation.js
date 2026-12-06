import * as D from '../src/engine/draw.js';
import { postFx, walk, walkInput, card, tag, inset } from '../src/engine/cam-b-scene.js';
import { halation, cloneImage, getPx } from '../src/core/cam-b.js';

// 노을 역광 장면. 임계(밝기 190)보다 밝은 해와 등불만 골라 좁게 흐린 뒤 붉은 주황으로 더한다.
// 해 아래쪽은 언덕에 가려지고, 붉은 번짐이 어두운 언덕 능선 위로 넘어온다.
const SUN = { x: 150, y: 94, r: 20 };
const OPT = { threshold: 190, radius: 4, strength: 1.7 };
const PROBE = [SUN.x + SUN.r + 4, SUN.y]; // 해 테두리 4px 바깥

export default {
  id: 'cam-halation',
  keys: ['right', 'left'],
  frames: 240,
  variants: [
    { label: 'OFF', sub: '밝은 빛 테두리가 깨끗함', params: { strength: 0 } },
    { label: 'ON', sub: '강한 빛 둘레에 붉은 번짐', params: { strength: OPT.strength } },
  ],
  input: (f) => walkInput(f, 10, 120, 136, 236),
  init: () => ({ heroX: 70, flip: false, gain: [0, 0, 0] }),
  update(s, inp) { walk(s, inp, 1.4, 40, 250); },
  draw(ctx, s, { assets, params }) {
    postFx(ctx, assets, s, { mode: 'dusk', poles: false, sun: SUN, lamps: [40, 280] }, (buf) => {
      const before = getPx(cloneImage(buf), ...PROBE);
      const out = halation(buf, { ...OPT, strength: params.strength });
      const after = getPx(out, ...PROBE);
      s.gain = after.map((v, i) => v - before[i]);
      return out;
    });
    inset(ctx, 262, 52, 34, 28, 190, 24, 2.2, '등불 확대');
    const on = params.strength > 0;
    card(ctx, `해 둘레 R +${s.gain[0]}`, 8, 154, on ? D.C.off : D.C.on);
    card(ctx, `G +${s.gain[1]} · B +${s.gain[2]}`, 8, 170, on ? D.C.info : D.C.on);
    tag(ctx, '밝기 190 넘는 곳만, 반경 4px');
  },
};
