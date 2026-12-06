import { createLockSim, inGlobalOrder } from '../src/core/net-b.js';
import * as D from '../src/engine/draw.js';
import { tag, arrow, sec } from '../src/engine/net-b-ui.js';

const GROUND = 140;
const REACH = 20;
const SLOT = { crate: 138, gem: 182 }; // 가운데 선반 위 자리
const ORDER = ['crate', 'gem']; // ON: 모두 "상자 먼저, 보석 나중"
const NAME = { crate: '상자', gem: '보석' };
// 둘 다 보석을 상자에 담아 포장해야 한다. 각자 자기 쪽에 가까운 자원부터 잡으려 한다.
const WHO = [
  { name: '용사', img: 'hero', x: 58, needs: ['crate', 'gem'], flip: false },
  { name: '주민', img: 'npc', x: 262, needs: ['gem', 'crate'], flip: true },
];

function item(ctx, assets, r, x, feetY) {
  if (r === 'crate') D.sprite(ctx, assets.crate, x, feetY, 18);
  else D.sprite(ctx, assets.gem, x, feetY, 16);
}

export default {
  id: 'net-deadlock',
  keys: [],
  frames: 200,
  variants: [
    { label: 'OFF', sub: '각자 가까운 자원부터 잡음', params: { ordered: false } },
    { label: 'ON', sub: '모두 상자 먼저 잡는 규칙', params: { ordered: true } },
  ],
  input: () => ({}),
  init: ({ params }) => {
    const agents = WHO.map((w) => ({ needs: params.ordered ? inGlobalOrder(w.needs, ORDER) : w.needs, start: 12 }));
    return { sim: createLockSim({ resources: ORDER, agents, reach: REACH, work: 30 }), stuck: 0, said: false };
  },
  update(s) {
    s.sim.step();
    s.sim.agents.forEach((a, i) => {
      if (a.doneAt === s.sim.frame - 1) D.popup(s, `${WHO[i].name} 포장 완료`, WHO[i].x + (i ? -20 : 20), GROUND - 74, D.C.on, 60);
    });
    if (s.sim.deadlocked) {
      s.stuck++;
      if (!s.said) { s.said = true; D.popup(s, '서로 상대 자원을 기다림 = 교착', 160, 50, D.C.off, 80); }
    }
  },
  trace: (s) => ({ f: s.sim.frame, dead: s.sim.deadlocked, done: s.sim.agents.map((a) => a.doneAt), wait: s.sim.agents.map((a) => a.wait) }),
  draw(ctx, s, { assets }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    tag(ctx, '가상의 두 캐릭터 (시뮬레이션)', 30);
    const { holder, agents } = s.sim;
    // 공용 선반
    ctx.fillStyle = '#8a5a3b'; ctx.fillRect(116, 116, 88, 6);
    ctx.fillStyle = '#6b4329'; ctx.fillRect(122, 122, 5, 18); ctx.fillRect(193, 122, 5, 18);
    D.text(ctx, '공용 선반', 160, 130, { size: 8, color: D.C.white, bg: 'rgba(27,31,39,0.6)', align: 'center' });
    for (const r of ORDER) {
      if (holder[r] === null) item(ctx, assets, r, SLOT[r], 116);
      else { ctx.strokeStyle = 'rgba(27,31,39,0.35)'; ctx.setLineDash([3, 3]); ctx.strokeRect(SLOT[r] - 9, 98, 18, 18); ctx.setLineDash([]); }
    }
    agents.forEach((a, i) => {
      const w = WHO[i];
      D.sprite(ctx, assets[w.img], w.x, GROUND + 1, 42, { flip: w.flip, alpha: a.done ? 0.6 : 1 });
      D.text(ctx, w.name, w.x, GROUND + 12, { size: 8, color: D.C.white, bg: D.C.ink, align: 'center' });
      // 든 자원은 머리 위에. 막 잡은 자원은 선반에서 날아온다.
      a.held.forEach((r, k) => {
        const hx = w.x - (a.held.length - 1) * 10 + k * 20;
        const last = k === a.held.length - 1 && a.busy > 0;
        const t = last ? 1 - a.busy / REACH : 1;
        item(ctx, assets, r, SLOT[r] + (hx - SLOT[r]) * t, 116 + (GROUND - 44 - 116) * t);
      });
      const lx = w.x + (i ? -18 : 18);
      if (a.waitingFor) {
        D.text(ctx, `${NAME[a.waitingFor]} 기다림 ${sec(a.wait)}s`, lx, GROUND - 76, { size: 9, color: D.C.white, bg: D.C.off, align: 'center' });
      } else if (a.idx >= a.needs.length && !a.done && a.busy === 0) {
        D.text(ctx, '포장 중', lx, GROUND - 76, { size: 9, color: D.C.white, bg: D.C.on, align: 'center' });
      }
      if (a.done) D.text(ctx, '완료', w.x, GROUND - 52, { size: 9, color: D.C.white, bg: D.C.on, align: 'center' });
    });
    if (s.sim.deadlocked) {
      // 순환 대기 화살표: 기다리는 사람 → 그 자원을 든 사람
      arrow(ctx, WHO[0].x + 16, 84, WHO[1].x - 16, 84, D.C.off, 2);
      arrow(ctx, WHO[1].x - 16, 92, WHO[0].x + 16, 92, D.C.off, 2);
    }
    const done = agents.filter((a) => a.done).length;
    const msg = `완료 ${done}/2 · 둘 다 멈춘 시간 ${sec(s.stuck)}s`;
    D.text(ctx, msg, 8, 168, { size: 10, color: D.C.white, bg: s.stuck ? D.C.off : done === 2 ? D.C.on : D.C.ink });
    D.drawPopups(ctx, s);
  },
};
