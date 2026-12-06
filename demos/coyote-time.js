import { createBody, step } from '../src/core/platformer.js';
import * as D from '../src/engine/draw.js';

const solids = [{ x: 0, y: 140, w: 150, h: 40 }, { x: 222, y: 140, w: 98, h: 40 }];
const LEDGE_X = 150;
const JUMP_AT = 76;

export default {
  id: 'coyote-time',
  keys: ['right', 'jump'],
  frames: 180,
  variants: [
    { label: 'OFF', sub: '발판을 벗어나면 점프 불가', params: { coyoteFrames: 0 } },
    { label: 'ON', sub: '벗어난 뒤 6프레임(0.1초) 허용', params: { coyoteFrames: 6 } },
  ],
  speed: (f) => (f >= 64 && f < 96 ? 0.25 : 1),
  input: (f) => ({ right: f >= 12 && f < 135, jump: f >= JUMP_AT && f < JUMP_AT + 10 }),
  init: () => ({ body: createBody({ x: 30, y: 102, w: 14, h: 38 }), trail: [], leftAt: null, pressX: null }),
  update(s, inp, { frame, params }) {
    const b = s.body;
    if (b.y > 260) return;
    const was = b.grounded;
    step(b, inp, { solids }, params);
    if (was && !b.grounded && b.vy >= 0 && s.leftAt === null) s.leftAt = frame;
    if (inp.jumpPressed) {
      s.pressX = b.x + b.w / 2;
      const late = s.leftAt === null ? 0 : frame - s.leftAt;
      if (b.vy < 0) D.popup(s, `점프 성공 (벗어난 지 ${late}f)`, b.x + 7, b.y - 18, D.C.on, 70);
      else D.popup(s, `점프 무시됨 (벗어난 지 ${late}f)`, b.x + 7, b.y - 18, D.C.off, 70);
    }
    if (frame % 3 === 0) s.trail.push({ x: b.x + b.w / 2, y: b.y + b.h });
  },
  draw(ctx, s, { assets, params, frame }) {
    D.background(ctx);
    D.solids(ctx, solids);
    // 발판 끝 표시
    ctx.strokeStyle = 'rgba(27,31,39,0.5)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(LEDGE_X, 60); ctx.lineTo(LEDGE_X, 140); ctx.stroke();
    ctx.setLineDash([]);
    D.text(ctx, '발판 끝', LEDGE_X, 54, { size: 9, align: 'center', color: D.C.ink });
    D.trail(ctx, s.trail);
    const b = s.body;
    D.sprite(ctx, assets.hero, b.x + b.w / 2, b.y + b.h + 1, 42);
    // 코요테 창 표시
    if (params.coyoteFrames > 0 && s.leftAt !== null && b.vy >= 0) {
      const left = params.coyoteFrames - (frame - s.leftAt);
      if (left >= 0) D.bar(ctx, b.x - 8, b.y - 10, 30, 4, left / params.coyoteFrames, D.C.accent, `코요테 ${left}f`);
    }
    if (b.y > 180) D.text(ctx, '추락!', 186, 160, { size: 14, color: D.C.white, bg: D.C.off, align: 'center' });
    D.drawPopups(ctx, s);
  },
};
