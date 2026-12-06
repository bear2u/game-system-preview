import { platformerDemo, simulate } from '../src/engine/presets.js';
import * as D from '../src/engine/draw.js';

const solids = [{ x: 0, y: 140, w: 320, h: 40 }, { x: 40, y: 60, w: 60, h: 10 }];
const start = { x: 60, y: 60 };
// 오른쪽으로 걸어 높은 발판에서 떨어진 뒤 착지 5프레임 전에 점프를 누른다
const walk = (f) => ({ right: f >= 10 && f < 40 });
const log = simulate(start, { solids }, {}, walk, 120);
const LAND = log.findIndex((r) => r.landed && r.f > 20);
const PRESS = LAND - 5;

export default platformerDemo({
  id: 'jump-buffer',
  keys: ['right', 'jump'],
  frames: 150,
  solids, start, pit: false,
  variants: [
    { label: 'OFF', sub: '공중에서 누른 점프는 사라짐', params: { jumpBufferFrames: 0 } },
    { label: 'ON', sub: '착지 0.1초 전 입력을 기억', params: { jumpBufferFrames: 6 } },
  ],
  speed: (f) => (f >= PRESS - 8 && f < LAND + 16 ? 0.25 : 1),
  input: (f) => ({ ...walk(f), jump: f >= PRESS && f < PRESS + 14 }),
  afterStep(s, inp, { frame, params }) {
    const b = s.body;
    if (inp.jumpPressed) { s.pressAt = frame; D.popup(s, '공중에서 점프 입력', b.x + 7, b.y - 16, D.C.ink, 40); }
    if (b.landed && s.pressAt !== undefined && s.landAt === undefined) s.landAt = frame;
    if (b.jumped) s.jumpedAfter = true;
    if (s.landAt !== undefined && frame === s.landAt + 4 && !s.jumpedAfter) D.popup(s, '착지했지만 점프 안 나감', b.x + 7, b.y - 30, D.C.off, 80);
    if (b.jumped && s.pressAt !== undefined && frame > s.pressAt) D.popup(s, `착지 즉시 점프 (${frame - s.pressAt}f 전 입력)`, b.x + 7, b.y - 30, D.C.on, 70);
  },
  drawOver(ctx, s, { frame, params }) {
    const b = s.body;
    if (s.pressAt !== undefined && !b.grounded && b.vy > 0 && params.jumpBufferFrames) {
      const left = params.jumpBufferFrames - (frame - s.pressAt);
      if (left >= 0) D.bar(ctx, b.x - 8, b.y - 10, 30, 4, left / params.jumpBufferFrames, D.C.accent, `버퍼 ${left}f`);
    }
  },
});
