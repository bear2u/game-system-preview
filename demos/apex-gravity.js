import { platformerDemo } from '../src/engine/presets.js';
import * as D from '../src/engine/draw.js';

const solids = [{ x: 0, y: 140, w: 320, h: 40 }];
export default platformerDemo({
  id: 'apex-gravity',
  keys: ['right', 'jump'],
  frames: 190,
  solids, start: { x: 30, y: 140 }, pit: false, trailEvery: 2,
  variants: [
    { label: 'OFF', sub: '올라갈 때·내려올 때 같은 중력', params: { runSpeed: 1.3, jumpVel: -6.8 } },
    { label: 'ON', sub: '정점에서 둥실, 내려올 땐 더 빨리', params: { runSpeed: 1.3, jumpVel: -6.8, apexGravityMul: 0.35, apexThreshold: 1.4, fallGravityMul: 1.7 } },
  ],
  input: (f) => ({ right: f < 185, jump: (f >= 15 && f < 60) || (f >= 100 && f < 150) }),
  onInit: (s) => { s.air = 0; },
  afterStep(s, inp, { frame }) {
    const b = s.body;
    if (b.jumped) s.air = 0;
    if (!b.grounded) s.air++;
    if (b.landed && s.air > 0) D.popup(s, `체공 ${(s.air / 60).toFixed(2)}s`, b.x + 7, b.y - 12, D.C.info, 60);
  },
  drawUnder(ctx) { D.text(ctx, '점 간격 = 2프레임: 촘촘할수록 느리게 움직인 구간', 160, 166, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'center' }); },
});
