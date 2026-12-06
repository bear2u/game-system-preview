import { platformerDemo } from '../src/engine/presets.js';
import * as D from '../src/engine/draw.js';

const solids = [{ x: 0, y: 140, w: 120, h: 40 }, { x: 160, y: 86, w: 160, h: 94 }];
export default platformerDemo({
  id: 'ledge-assist',
  frames: 150,
  solids, start: { x: 40, y: 140 },
  variants: [
    { label: 'OFF', sub: '조금 모자라면 벽에 걸려 떨어짐', params: { runSpeed: 2 } },
    { label: 'ON', sub: '6px 이내로 모자라면 위로 밀어 올림', params: { runSpeed: 2, ledgeAssist: 7 } },
  ],
  speed: (f) => (f >= 54 && f < 72 ? 0.25 : 1),
  input: (f) => ({ right: f >= 10 && f < 120, jump: f >= 45 && f < 75 }),
  afterStep(s, inp) {
    const b = s.body;
    if (b.assisted) D.popup(s, '모서리 보정!', b.x + 7, b.y - 12, D.C.on, 70);
    if (!s.bonk && !b.grounded && inp.right && b.vx === 0) { s.bonk = true; D.popup(s, '모서리에 걸림', b.x, b.y - 12, D.C.off, 70); }
  },
  drawUnder(ctx) {
    ctx.strokeStyle = 'rgba(229,72,77,0.8)'; ctx.lineWidth = 2;
    ctx.strokeRect(154, 80, 12, 12); ctx.lineWidth = 1;
  },
});
