import { createLoader, loadTrigger } from '../src/core/resp.js';
import * as D from '../src/engine/draw.js';
import { simTag } from '../src/engine/resp-ui.js';

const GROUND = 140;
const DOOR_X = 262;
const RADIUS = 150;
const LOAD = 72; // 다음 맵 불러오기 1.2초 (시뮬레이션)
const SPEED = 2;

function door(ctx, x) {
  ctx.fillStyle = '#6b7280'; D.roundRect(ctx, x - 4, GROUND - 58, 44, 58, 6); ctx.fill();
  ctx.fillStyle = '#1b1f27';
  ctx.beginPath(); ctx.moveTo(x + 4, GROUND); ctx.lineTo(x + 4, GROUND - 34); ctx.arc(x + 18, GROUND - 34, 14, Math.PI, 0); ctx.lineTo(x + 32, GROUND); ctx.fill();
}

export default {
  id: 'resp-prefetch',
  keys: ['right'],
  frames: 236,
  variants: [
    { label: 'OFF', sub: '문에 닿아야 다음 맵을 불러옴', params: { prefetch: false } },
    { label: 'ON', sub: '문에 가까워지면 미리 불러옴', params: { prefetch: true } },
  ],
  input: (f) => ({ right: f >= 6 }),
  init: () => ({ x: 20, map: 1, loader: createLoader(LOAD), waited: 0, f: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    if (s.map === 1 && !s.loader.started && loadTrigger({ x: s.x, doorX: DOOR_X, radius: RADIUS, prefetch: params.prefetch })) {
      s.loader.start();
    }
    s.loader.tick();
    if (!inp.right) return;
    if (s.map === 1 && s.x >= DOOR_X) {
      if (!s.loader.ready) { s.waited++; return; }
      s.map = 2; s.x = 20;
      return;
    }
    s.x = Math.min(300, s.x + SPEED);
  },
  trace: (s) => ({ x: s.x, map: s.map, p: +s.loader.progress.toFixed(2), waited: s.waited }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    if (s.map === 2) {
      ctx.fillStyle = 'rgba(60,40,110,0.35)'; ctx.fillRect(0, 0, 320, 180);
      D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
      D.sprite(ctx, assets.tower, 250, GROUND + 1, 90);
      D.text(ctx, '다음 맵', 160, 40, { size: 11, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'center' });
      D.text(ctx, `문 앞에서 멈춘 시간 ${(s.waited / 60).toFixed(1)}초`, 160, 62, { size: 11, color: D.C.white, bg: s.waited ? D.C.off : D.C.on, align: 'center' });
    } else {
      D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
      door(ctx, DOOR_X + 4);
      if (params.prefetch) {
        const tx = DOOR_X - RADIUS;
        ctx.strokeStyle = D.C.info; ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(tx, 56); ctx.lineTo(tx, GROUND); ctx.stroke(); ctx.setLineDash([]);
        D.text(ctx, '여기서 미리 불러오기', tx, 50, { size: 9, color: D.C.white, bg: D.C.info, align: 'center' });
      } else {
        D.text(ctx, '문에 닿으면 불러오기', DOOR_X + 2, 50, { size: 9, color: D.C.white, bg: '#5b616e', align: 'center' });
      }
      if (s.loader.started) D.bar(ctx, DOOR_X - 40, 66, 60, 6, s.loader.progress, s.loader.ready ? D.C.on : D.C.accent, '');
      if (s.loader.started) D.text(ctx, s.loader.ready ? '준비 완료' : `다음 맵 ${Math.round(s.loader.progress * 100)}%`, DOOR_X - 10, 80, { size: 9, align: 'center' });
      if (s.waited > 0 && !s.loader.ready) {
        ctx.fillStyle = 'rgba(27,31,39,0.35)'; ctx.fillRect(0, 0, 320, 180);
        D.text(ctx, `불러오는 중... 멈춤 ${(s.waited / 60).toFixed(1)}초`, 160, 104, { size: 12, color: D.C.white, bg: D.C.off, align: 'center' });
      }
    }
    D.sprite(ctx, assets.hero, s.x, GROUND + 1, 42);
    simTag(ctx, '다음 맵 불러오기 1.2초 (시뮬레이션)', 168);
  },
};
