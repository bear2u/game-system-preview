import { platformerDemo } from '../src/engine/presets.js';
import * as D from '../src/engine/draw.js';

const solids = [{ x: 0, y: 140, w: 320, h: 40 }, { x: 90, y: 134, w: 230, h: 6 }, { x: 180, y: 129, w: 140, h: 5 }];
export default platformerDemo({
  id: 'step-tolerance',
  keys: ['right'],
  frames: 150,
  solids, start: { x: 20, y: 140 }, pit: false,
  variants: [
    { label: 'OFF', sub: '6px 턱에도 몸이 걸려 멈춤', params: { runSpeed: 1.8 } },
    { label: 'ON', sub: '8px 이하 턱은 자연스럽게 넘음', params: { runSpeed: 1.8, stepHeight: 8 } },
  ],
  input: (f) => ({ right: f >= 10 && f < 150 }),
  afterStep(s, inp) {
    const b = s.body;
    if (b.stepped > 0) D.popup(s, `턱 ${b.stepped.toFixed(0)}px 넘음`, b.x + 7, b.y - 12, D.C.on, 40);
    if (inp.right && b.vx === 0 && !s.stuck) { s.stuck = true; D.popup(s, '턱에 걸려 멈춤', b.x + 7, b.y - 12, D.C.off, 90); }
  },
});
