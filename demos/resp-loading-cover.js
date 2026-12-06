import { createLoader, loadingScreenFrames } from '../src/core/resp.js';
import * as D from '../src/engine/draw.js';
import { simTag } from '../src/engine/resp-ui.js';

const GROUND = 140;
const GOAL_X = 200;
const LOAD = 90; // 다음 스테이지 불러오기 1.5초 (시뮬레이션, 두 화면 같음)
const SPEED = 2;

function flag(ctx, x) {
  ctx.fillStyle = '#5b616e'; ctx.fillRect(x, GROUND - 60, 3, 60);
  ctx.fillStyle = D.C.off; ctx.beginPath(); ctx.moveTo(x + 3, GROUND - 60); ctx.lineTo(x + 25, GROUND - 52); ctx.lineTo(x + 3, GROUND - 44); ctx.fill();
}

function corridor(ctx, f) {
  ctx.fillStyle = '#3a3f4b'; ctx.fillRect(0, 0, 320, 180);
  ctx.fillStyle = '#545a68'; ctx.fillRect(0, 84, 320, GROUND - 84);
  // 벽돌 줄 (천천히 지나가 보이게)
  ctx.fillStyle = '#4a505d';
  for (let y = 92; y < GROUND; y += 12) for (let x = -24 + ((y / 12) % 2) * 12 - (f % 24); x < 320; x += 24) ctx.fillRect(x, y, 22, 10);
  ctx.fillStyle = '#2a2e37'; ctx.fillRect(0, 70, 320, 14); ctx.fillRect(0, GROUND, 320, 40);
  ctx.fillStyle = D.C.accent;
  for (let x = 40 - (f % 80); x < 320; x += 80) { ctx.beginPath(); ctx.arc(x, 100, 3, 0, 7); ctx.fill(); }
}

export default {
  id: 'resp-loading-cover',
  keys: ['right'],
  frames: 224,
  variants: [
    { label: 'OFF', sub: '스테이지 사이에 로딩 화면', params: { cover: 0 } },
    { label: 'ON', sub: '좁은 복도를 걷는 동안 몰래 불러옴', params: { cover: 96 } },
  ],
  input: (f) => ({ right: f >= 6 }),
  init: () => ({ x: 80, phase: 'stage1', loader: createLoader(LOAD), t: 0, seen: 0, f: 0 }),
  update(s, inp, { frame, params }) {
    s.f = frame;
    s.loader.tick();
    if (s.phase === 'stage1') {
      if (inp.right) s.x += SPEED;
      if (s.x >= GOAL_X) { s.loader.start(); s.phase = params.cover ? 'cover' : 'loading'; s.t = 0; s.x = 40; }
      return;
    }
    if (s.phase === 'stage2') { if (inp.right) s.x = Math.min(300, s.x + SPEED); return; }
    s.t++;
    const screen = loadingScreenFrames({ load: LOAD, cover: params.cover });
    if (s.phase === 'cover') {
      s.x += 2;
      if (s.t >= params.cover) s.phase = screen ? 'loading' : 'stage2';
      if (s.phase === 'stage2') s.x = 20;
    } else if (s.phase === 'loading') {
      s.seen++;
      if (s.t >= params.cover + screen) { s.phase = 'stage2'; s.x = 20; }
    }
  },
  trace: (s) => ({ phase: s.phase, t: s.t, seen: s.seen, p: +s.loader.progress.toFixed(2) }),
  draw(ctx, s, { assets }) {
    const seen = `로딩 화면을 본 시간 ${(s.seen / 60).toFixed(1)}초`;
    if (s.phase === 'loading') {
      ctx.fillStyle = '#111418'; ctx.fillRect(0, 0, 320, 180);
      D.text(ctx, '로딩 중...', 160, 80, { size: 14, color: D.C.white, align: 'center' });
      D.bar(ctx, 100, 98, 120, 6, s.loader.progress, D.C.accent, '');
      D.text(ctx, seen, 160, 140, { size: 11, color: D.C.white, bg: D.C.off, align: 'center' });
      simTag(ctx, '불러오기 1.5초 (시뮬레이션)', 168);
      return;
    }
    if (s.phase === 'cover') {
      corridor(ctx, s.t);
      D.text(ctx, '복도: 걷는 동안 다음 스테이지를 불러옴', 160, 46, { size: 10, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'center' });
      D.text(ctx, `뒤에서 불러오는 중 ${Math.round(s.loader.progress * 100)}%`, 160, 62, { size: 9, color: D.C.ink, bg: D.C.accent, align: 'center' });
    } else {
      D.background(ctx, { pit: false });
      if (s.phase === 'stage2') { ctx.fillStyle = 'rgba(60,40,110,0.35)'; ctx.fillRect(0, 0, 320, 180); }
      D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
      if (s.phase === 'stage1') { flag(ctx, GOAL_X + 10); D.text(ctx, '1스테이지 끝', GOAL_X + 10, 64, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'center' }); }
      else {
        D.sprite(ctx, assets.tower, 250, GROUND + 1, 90);
        D.text(ctx, '2스테이지', 160, 40, { size: 11, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'center' });
      }
    }
    D.sprite(ctx, assets.hero, s.x, GROUND + 1, 42);
    if (s.phase !== 'stage1') D.text(ctx, seen, 160, 160, { size: 11, color: D.C.white, bg: s.seen ? D.C.off : D.C.on, align: 'center' });
    simTag(ctx, '불러오기 1.5초 (시뮬레이션)', 30);
  },
};
