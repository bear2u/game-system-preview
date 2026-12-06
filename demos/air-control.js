import { platformerDemo } from '../src/engine/presets.js';
import * as D from '../src/engine/draw.js';

const solids = [{ x: 0, y: 140, w: 80, h: 40 }, { x: 100, y: 118, w: 26, h: 62 }, { x: 270, y: 140, w: 50, h: 40 }];
const J = 30;
export default platformerDemo({
  id: 'air-control',
  frames: 150,
  solids, start: { x: 20, y: 140 }, trailEvery: 2,
  variants: [
    { label: 'OFF', sub: '공중에선 방향을 못 바꿈', params: { runSpeed: 2.6, accel: 0.3, airControl: 0 } },
    { label: 'ON', sub: '공중에서도 약하게(30%) 방향 전환', params: { runSpeed: 2.6, accel: 0.3, airControl: 0.3 } },
  ],
  speed: (f) => (f >= J && f < J + 40 ? 0.5 : 1),
  // 너무 세게 뛰었다는 걸 깨닫고 공중에서 왼쪽을 눌러 기둥에 내려앉으려 한다
  input: (f) => ({ right: f >= 10 && f < J + 2, jump: f >= J && f < J + 20, left: f >= J + 2 && f < J + 16 }),
  afterStep(s, inp, { frame }) {
    const b = s.body;
    if (frame === J + 2) D.popup(s, '공중에서 ← 입력', b.x + 7, b.y - 14, D.C.ink, 50);
    if (b.landed && b.y < 100) D.popup(s, '기둥에 착지', b.x + 7, b.y - 14, D.C.on, 80);
  },
  drawOver(ctx, s) { if (s.body.y > 180) D.text(ctx, '추락!', 190, 160, { size: 14, color: D.C.white, bg: D.C.off, align: 'center' }); },
});
