import { createBody, step } from '../src/core/platformer.js';
import { follow, lookahead } from '../src/core/feel.js';
import * as D from '../src/engine/draw.js';
import { drawHero } from '../src/engine/presets.js';

const WORLD_W = 1100;
const solids = [{ x: -100, y: 140, w: WORLD_W + 200, h: 40 }];
const BLOBS = [520, 860];
export default {
  id: 'camera-lookahead',
  keys: ['right'],
  frames: 260,
  variants: [
    { label: 'OFF', sub: '카메라 중심 = 캐릭터', params: { ahead: 0 } },
    { label: 'ON', sub: '달리는 방향으로 카메라를 앞세움', params: { ahead: 90 } },
  ],
  input: (f) => ({ right: f >= 10 && f < 250 }),
  init: () => ({ body: createBody({ x: 60, y: 102, w: 14, h: 38 }), camX: 60, off: 0, seen: new Set(), popups: [] }),
  update(s, inp, { params }) {
    const b = s.body;
    step(b, inp, { solids }, { runSpeed: 2.8 });
    s.off = follow(s.off, lookahead(b.vx, { maxSpeed: 2.8, distance: params.ahead }), 0.06);
    s.camX = b.x + 7 + s.off;
    BLOBS.forEach((x) => {
      if (!s.seen.has(x) && x - (s.camX + 160) < 0) { s.seen.add(x); D.popup(s, `적 발견! 거리 ${Math.round(x - b.x)}px`, 160, 60, D.C.off, 60); }
    });
  },
  draw(ctx, s, { assets }) {
    D.background(ctx, { pit: false });
    ctx.save();
    ctx.translate(Math.round(160 - s.camX), 0);
    // 거리 눈금
    for (let x = 0; x < WORLD_W; x += 100) { ctx.fillStyle = 'rgba(27,31,39,0.25)'; ctx.fillRect(x, 60, 2, 80); }
    D.solids(ctx, solids);
    BLOBS.forEach((x) => D.sprite(ctx, assets.blob, x, 141, 34));
    drawHero(ctx, assets, s.body, { facing: 1 });
    // 앞쪽 시야
    const hx = s.body.x + 7;
    const vis = s.camX + 160 - hx;
    ctx.strokeStyle = D.C.info; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(hx, 158); ctx.lineTo(hx + vis - 4, 158); ctx.stroke(); ctx.lineWidth = 1;
    D.text(ctx, `앞쪽 시야 ${Math.round(vis)}px`, hx + vis / 2, 166, { size: 9, color: D.C.white, bg: D.C.info, align: 'center' });
    ctx.restore();
    ctx.strokeStyle = 'rgba(229,72,77,0.8)'; ctx.beginPath(); ctx.moveTo(160, 24); ctx.lineTo(160, 34); ctx.stroke();
    D.text(ctx, '카메라 중심', 160, 40, { size: 8, align: 'center' });
    D.drawPopups(ctx, s);
  },
};
