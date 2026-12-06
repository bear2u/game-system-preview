import { createServiceSim, effectivePriority } from '../src/core/net-b.js';
import * as D from '../src/engine/draw.js';
import { tag, chip, sec } from '../src/engine/net-b-ui.js';

const GROUND = 140;
const SERVICE = 30; // 주문 하나 0.5초
const EVERY = 25; // 길드 주문이 0.42초마다 새로 들어온다
const AGING = 40; // ON: 0.67초 기다릴 때마다 점수 +1
const GUILD = '#3e63dd', VILLAGER = '#f76b15';

export const STARVE = { service: SERVICE, every: EVERY, aging: AGING, villagerAt: 5 };
export const arrivals = (frames) => [
  ...Array.from({ length: Math.ceil(frames / EVERY) }, (_, k) => ({ who: 'guild', prio: 3, at: k * EVERY })),
  { who: 'villager', prio: 1, at: STARVE.villagerAt },
];

export default {
  id: 'net-starvation',
  keys: [],
  frames: 250,
  variants: [
    { label: 'OFF', sub: '항상 우선순위 높은 주문부터', params: { aging: 0 } },
    { label: 'ON', sub: '오래 기다리면 점수가 오름', params: { aging: AGING } },
  ],
  input: () => ({}),
  init: ({ params }) => ({ sim: createServiceSim({ arrivals: arrivals(250), service: SERVICE, aging: params.aging }), villagerDone: null }),
  update(s) {
    s.sim.step();
    const c = s.sim.current;
    if (c && c.who === 'villager' && c.startedAt === s.sim.frame - 1) {
      D.popup(s, `주민 주문 시작 (기다린 시간 ${sec(c.startedAt - c.at)}s)`, 160, 56, D.C.on, 90);
    }
  },
  trace: (s) => ({ f: s.sim.frame, served: s.sim.served.map((r) => r.who[0] + r.startedAt).join(' '), q: s.sim.queue.length }),
  draw(ctx, s, { assets, params }) {
    D.background(ctx, { pit: false });
    D.solids(ctx, [{ x: 0, y: GROUND, w: 320, h: 40 }]);
    tag(ctx, '대장간 주문 대기열 (시뮬레이션)', 30);
    const now = s.sim.frame;
    // 대장장이와 모루
    D.sprite(ctx, assets.npc, 30, GROUND + 1, 40);
    ctx.fillStyle = '#3a3f4b'; ctx.fillRect(52, GROUND - 14, 30, 8); ctx.fillRect(60, GROUND - 6, 14, 6);
    const c = s.sim.current;
    if (c) {
      chip(ctx, 46, 84, 42, 20, c.who === 'guild' ? GUILD : VILLAGER, c.who === 'guild' ? '길드' : '주민', { size: 10 });
      D.bar(ctx, 46, 108, 42, 5, (now - c.startedAt) / SERVICE, D.C.on);
    }
    D.text(ctx, '처리 중', 67, 74, { size: 8, color: D.C.ink, align: 'center' });
    // 대기열 (먼저 온 순서로 왼쪽부터)
    const q = [...s.sim.queue].sort((a, b) => a.at - b.at).slice(0, 5);
    D.text(ctx, '대기열', 104, 74, { size: 8, color: D.C.ink });
    q.forEach((r, k) => {
      const x = 104 + k * 42, v = r.who === 'villager';
      const wait = now - r.at;
      chip(ctx, x, 84, 38, 20, v ? VILLAGER : GUILD, v ? '주민' : '길드', { size: 10, stroke: v && wait > 60 ? D.C.off : null, lw: 3 });
      D.text(ctx, `${sec(wait)}s`, x + 19, 113, { size: 9, color: v && wait > 60 ? D.C.off : D.C.ink, align: 'center' });
      if (params.aging) D.text(ctx, `점수 ${effectivePriority(r, now, { aging: params.aging }).toFixed(1)}`, x + 19, 125, { size: 8, color: D.C.ink, align: 'center' });
    });
    if (!params.aging) D.text(ctx, '점수 = 길드 3, 주민 1 (고정)', 104, 125, { size: 8, color: D.C.ink });
    const guildDone = s.sim.served.filter((r) => r.who === 'guild').length;
    const vil = [...s.sim.served, ...(c ? [c] : []), ...s.sim.queue].find((r) => r.who === 'villager') || { at: now };
    const vWait = vil.startedAt !== undefined ? vil.startedAt - vil.at : now - vil.at;
    D.text(ctx, `길드 주문 처리 ${guildDone}건`, 8, 150, { size: 9, color: D.C.white, bg: 'rgba(27,31,39,0.7)' });
    const started = vil.startedAt !== undefined;
    D.text(ctx, started ? `주민 주문: ${sec(vWait)}s 기다린 뒤 처리` : `주민 주문: ${sec(vWait)}s째 기다리는 중`, 8, 168, { size: 10, color: D.C.white, bg: started ? D.C.on : vWait > 60 ? D.C.off : D.C.ink });
    D.drawPopups(ctx, s);
  },
};
