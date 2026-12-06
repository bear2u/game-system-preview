import { createPortalSim } from '../src/core/net-b.js';
import * as D from '../src/engine/draw.js';
import { tag } from '../src/engine/net-b-ui.js';

const GROUND = 140;
const PX = 160; // 1인용 포털
const GAP = 18; // 포털 가장자리에서 캐릭터 중심까지
const FIXED = 20; // OFF: 둘 다 똑같이 20프레임 쉬고 다시 간다
const SEED = 11;
const WHO = [{ name: '용사', img: 'hero', side: -1 }, { name: '주민', img: 'npc', side: 1 }];

export const LIVELOCK = { seed: SEED, fixed: FIXED, start: 70 };

export default {
  id: 'net-livelock',
  keys: [],
  frames: 220,
  variants: [
    { label: 'OFF', sub: '부딪히면 둘 다 0.33초 쉬고 재시도', params: { random: false } },
    { label: 'ON', sub: '쉬는 시간을 무작위로(0.07~0.55초)', params: { random: true } },
  ],
  input: () => ({}),
  init: ({ params }) => {
    const rand = D.rng(SEED);
    const backoff = params.random ? () => 4 + Math.floor(rand() * 30) : () => FIXED;
    return { sim: createPortalSim({ agents: [{ dist: LIVELOCK.start }, { dist: LIVELOCK.start }], backoff }), moved: 0, prev: [LIVELOCK.start, LIVELOCK.start], bumps: 0 };
  },
  update(s) {
    s.sim.step();
    s.sim.agents.forEach((a, i) => { s.moved += Math.abs(a.dist - s.prev[i]); s.prev[i] = a.dist; });
    if (s.sim.bumps > s.bumps) {
      s.bumps = s.sim.bumps;
      D.popup(s, '먼저 가세요', PX - 46, GROUND - 62, D.C.ink, 30);
      D.popup(s, '아뇨, 먼저', PX + 46, GROUND - 62, D.C.ink, 30);
    }
    s.sim.agents.forEach((a, i) => {
      if (a.doneAt === s.sim.frame - 1) D.popup(s, `${WHO[i].name} 입장`, PX, GROUND - 76, D.C.on, 50);
    });
  },
  trace: (s) => ({ f: s.sim.frame, bumps: s.sim.bumps, moved: s.moved, done: s.sim.agents.map((a) => a.doneAt), ph: s.sim.agents.map((a) => a.phase) }),
  draw(ctx, s, { assets }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    tag(ctx, '가상의 두 캐릭터 (시뮬레이션)', 30);
    // 포털
    ctx.save();
    ctx.fillStyle = 'rgba(142,78,198,0.25)';
    ctx.beginPath(); ctx.ellipse(PX, GROUND - 24, 14, 26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8e4ec6'; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
    D.text(ctx, '1인용 포털', PX, GROUND + 12, { size: 8, color: D.C.white, bg: '#8e4ec6', align: 'center' });
    s.sim.agents.forEach((a, i) => {
      const w = WHO[i];
      if (a.done) return;
      let x = PX + w.side * (GAP + a.dist);
      let alpha = 1;
      if (a.phase === 'enter') { const k = 1 - a.t / 30; x = PX + w.side * GAP * (1 - k); alpha = 1 - k; }
      D.sprite(ctx, assets[w.img], x, GROUND + 1, 40, { flip: w.side > 0 ? a.phase !== 'back' : a.phase === 'back', alpha });
      if (a.phase === 'pause') D.text(ctx, '쉬는 중', x, GROUND - 50, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.7)', align: 'center' });
    });
    const done = s.sim.agents.filter((a) => a.done).length;
    D.text(ctx, `재시도 ${s.sim.bumps}번 · 움직인 거리 ${Math.round(s.moved)}px`, 8, 150, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.7)' });
    D.text(ctx, `포털에 들어간 사람 ${done}/2`, 8, 168, { size: 10, color: D.C.white, bg: done === 2 ? D.C.on : s.sim.bumps >= 3 ? D.C.off : D.C.ink });
    D.drawPopups(ctx, s);
  },
};
