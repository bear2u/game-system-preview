import { platformerDemo, speedGraph } from '../src/engine/presets.js';

const solids = [{ x: 0, y: 140, w: 320, h: 40 }];
export default platformerDemo({
  id: 'accel-curve',
  keys: ['left', 'right'],
  frames: 200,
  solids, start: { x: 20, y: 140 }, pit: false, trailEvery: 4,
  variants: [
    { label: 'OFF', sub: '누르자마자 최고 속도', params: { runSpeed: 2.4 } },
    { label: 'ON', sub: '천천히 시작해 점점 빨라짐', params: { runSpeed: 2.4, accel: 0.06 } },
  ],
  input: (f) => ({ right: f >= 15 && f < 105, left: f >= 125 && f < 185 }),
  onInit: (s) => { s.v = []; },
  afterStep: (s) => s.v.push(s.body.vx),
  drawOver: (ctx, s) => speedGraph(ctx, s.v, { label: '수평 속도', max: 2.6 }),
});
