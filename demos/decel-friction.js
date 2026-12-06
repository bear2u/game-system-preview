import { platformerDemo, speedGraph } from '../src/engine/presets.js';
import * as D from '../src/engine/draw.js';

const solids = [{ x: 0, y: 140, w: 320, h: 40 }];
const ICE = { x: 170, w: 150 };
export default platformerDemo({
  id: 'decel-friction',
  keys: ['left', 'right'],
  frames: 210,
  solids, start: { x: 20, y: 140 }, pit: false, trailEvery: 4,
  variants: [
    { label: 'OFF', sub: '손을 떼면 그 자리에 딱 멈춤', params: { runSpeed: 2.4, accel: 0.25, ice: false } },
    { label: 'ON', sub: '감속 곡선 + 얼음 위에선 더 미끄러짐', params: { runSpeed: 2.4, accel: 0.25, decel: 0.12, ice: true } },
  ],
  input: (f) => ({ right: (f >= 10 && f < 50) || (f >= 110 && f < 150) }),
  mapInput: (inp, s, { params }) => inp,
  beforeStep(s, inp, { params }) {
    if (!params.ice) return;
    const cx = s.body.x + 7;
    params.decel = cx > ICE.x ? 0.03 : 0.12;
  },
  onInit: (s) => { s.v = []; },
  afterStep(s, inp, { frame }) {
    s.v.push(s.body.vx);
    if (frame === 50 || frame === 150) s.releaseX = s.body.x;
  },
  drawUnder(ctx, s, { params }) {
    ctx.fillStyle = 'rgba(190,235,255,0.95)';
    ctx.fillRect(ICE.x, 140, ICE.w, 6);
    D.text(ctx, '얼음', ICE.x + 75, 154, { size: 9, color: D.C.white, bg: 'rgba(62,99,221,0.8)', align: 'center' });
  },
  drawOver: (ctx, s) => speedGraph(ctx, s.v, { label: '수평 속도', max: 2.6 }),
});
