import * as D from '../src/engine/draw.js';
import { WATER, initActors, stepActors, drawWorld, drawWaterBase, drawWaterTop, drawMirrored, card } from '../src/engine/refl-scene.js';

export default {
  id: 'refl-planar',
  keys: ['left', 'right', 'jump'],
  frames: 220,
  variants: [
    { label: 'OFF', sub: '반사 없음: 장면 1번 그림', params: { planar: false } },
    { label: 'ON', sub: '평면 반사: 뒤집어 1번 더 그림', params: { planar: true } },
  ],
  input: (f) => ({ right: f >= 10 && f < 75, left: f >= 120 && f < 180, jump: (f >= 34 && f < 46) || (f >= 150 && f < 162) }),
  init: () => initActors(),
  update(s, inp, { frame }) { stepActors(s, inp, frame); },
  draw(ctx, s, { assets, params }) {
    let draws = 0;
    const world = (c) => { draws++; drawWorld(c, s, assets); };
    world(ctx);
    drawWaterBase(ctx);
    if (params.planar) drawMirrored(ctx, world);
    drawWaterTop(ctx);
    if (params.planar) {
      // 거울 축 표시: 주인공 발과 반사의 발이 수면에서 만난다
      const b = s.body, top = b.y + b.h - 42;
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.moveTo(b.x + b.w + 8, top); ctx.lineTo(b.x + b.w + 8, 2 * WATER - top); ctx.stroke();
      ctx.setLineDash([]);
    }
    card(ctx, `장면 그리기 ${draws}회 / 프레임`, 8, 150, params.planar ? D.C.on : D.C.off);
    card(ctx, params.planar ? '위 장면이 거꾸로 비침 (점프·보석까지)' : '물웅덩이에 아무것도 안 비침', 8, 166);
  },
};
