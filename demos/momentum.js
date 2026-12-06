import { platformerDemo, speedGraph } from '../src/engine/presets.js';
import * as D from '../src/engine/draw.js';

const solids = [{ x: 0, y: 140, w: 130, h: 40 }, { x: 205, y: 140, w: 115, h: 40 }];
export default platformerDemo({
  id: 'momentum',
  frames: 170,
  solids, start: { x: 10, y: 140 }, trailEvery: 2,
  variants: [
    { label: 'OFF', sub: '점프·착지 때 속도가 0으로 초기화', params: { runSpeed: 2.6, accel: 0.07, decel: 0.12, keepMomentum: false } },
    { label: 'ON', sub: '달리던 속도가 점프·착지로 이어짐', params: { runSpeed: 2.6, accel: 0.07, decel: 0.12 } },
  ],
  input: (f) => ({ right: f >= 5 && f < 100, jump: f >= 62 && f < 86 }),
  onInit: (s) => { s.v = []; },
  afterStep(s) {
    const b = s.body;
    s.v.push(b.vx);
    if (b.jumped) D.popup(s, `점프 순간 속도 ${b.vx.toFixed(1)}`, b.x + 7, b.y - 14, D.C.ink, 60);
  },
  drawOver(ctx, s) {
    speedGraph(ctx, s.v, { label: '수평 속도', max: 2.8 });
    if (s.body.y > 180) D.text(ctx, '추락!', 168, 160, { size: 14, color: D.C.white, bg: D.C.off, align: 'center' });
  },
});
