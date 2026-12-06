import { platformerDemo } from '../src/engine/presets.js';
import * as D from '../src/engine/draw.js';

const solids = [{ x: 0, y: 140, w: 320, h: 40 }];
export default platformerDemo({
  id: 'fast-fall',
  keys: ['right', 'jump', 'down'],
  frames: 170,
  solids, start: { x: 30, y: 140 }, pit: false, trailEvery: 2,
  variants: [
    { label: 'OFF', sub: '아래를 눌러도 같은 속도로 낙하', params: { runSpeed: 1.4, jumpVel: -7.5 } },
    { label: 'ON', sub: '아래 입력 → 빠른 하강 + 착지 먼지', params: { runSpeed: 1.4, jumpVel: -7.5, fastFallMul: 3.2 } },
  ],
  input: (f) => ({ right: f < 165, jump: (f >= 15 && f < 20) || (f >= 90 && f < 95), down: (f >= 33 && f < 60) || (f >= 108 && f < 135) }),
  afterStep(s, inp, { params }) {
    const b = s.body;
    if (b.jumped) s.t0 = 0;
    if (s.t0 !== undefined) s.t0++;
    if (b.landed && s.t0) {
      D.popup(s, `점프→착지 ${(s.t0 / 60).toFixed(2)}s`, b.x + 7, b.y - 14, D.C.info, 60);
      if (params.fastFallMul > 1) D.burst(s.parts, b.x + 7, 139, 12, s.rand, { color: '#d9c3a5', speed: 2.2, life: 20, r: 3, up: 0.5 });
      s.t0 = undefined;
    }
  },
});
